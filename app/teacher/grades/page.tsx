'use client';

import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/data-table/Pagination';
import { SortHeader } from '@/components/ui/data-table/SortHeader';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ExportDropdown } from '@/components/ui/export-dropdown';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTableControls } from '@/hooks/use-table-controls';
import { friendlyError } from '@/lib/error-message';
import { readSheetFile } from '@/lib/csv';
import { type GradeImportPlan, planGradeImport } from '@/lib/grade-import';
import { useAlert } from '@/lib/use-alert';
import { useConfirm } from '@/lib/use-confirm';
import jsPDF from 'jspdf';
import { drawGenderTables, lastFirst } from '@/lib/gender-tables';
import { CheckCircle2, Clock, GraduationCap, History, Lock, Save, Search, Upload, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRefresh } from '@/lib/refresh-context';
import { formatDate, formatDateTime } from '@/lib/format-date';

interface Teacher {
  id: number;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  subject?: string;
  subjects?: string;
  specialization?: string;
  [key: string]: any;
}

type GradeStatus = 'pending' | 'approved' | 'rejected' | null;

interface GradeRow {
  id: number;
  name: string;
  studentId: string;
  grade: string;
  status: GradeStatus;
  gradeId: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  first_name?: string | null;
  last_name?: string | null;
  gender?: string | null;
}

// sortGrade/sortStatus: the values as of the last load or sort/filter change, so a row does not
// jump away while the teacher is typing its grade (the shown grade is always the live one)
type FlatGradeRow = GradeRow & { statusLabel: string; sortGrade: string; sortStatus: string };

const STATUS_CONFIG = {
  approved: { label: 'Approved', dot: 'bg-green-500', rowClass: 'bg-green-50' },
  rejected: { label: 'Rejected', dot: 'bg-red-500',   rowClass: 'bg-red-50'   },
  pending:  { label: 'Pending',  dot: 'bg-amber-400', rowClass: 'bg-amber-50' },
};

interface CsvImportSummary {
  matched: number;
  unmatched: string[];
  outOfRange: string[];
  blank: number;
  locked: GradeImportPlan['locked'];
}

export default function TeacherGrades() {
  const router = useRouter();
  const { refreshKey } = useRefresh();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [gradesData, setGradesData] = useState<GradeRow[]>([]);
  const [isSavingGrades, setIsSavingGrades] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [gradingLocked, setGradingLocked] = useState(false);
  const [passingThreshold, setPassingThreshold] = useState(75);
  const [csvSummary, setCsvSummary] = useState<CsvImportSummary | null>(null);
  // Grades read from a chosen file, waiting for the teacher to press "Import". They are NOT part of
  // the table's real values until then (so Submit Grades can never send them by accident).
  // student row id -> the grade from the file, and the grade the student has now ('' = none).
  const [pendingImport, setPendingImport] = useState<Record<string, { grade: string; before: string }>>({});
  const pendingCount = Object.keys(pendingImport).length;
  const endImportReview = () => {
    setPendingImport({});
    setCsvSummary(null);
  };
  const applyImport = () => {
    setGradesData((prev) =>
      prev.map((s) => (String(s.id) in pendingImport && s.status !== 'approved' ? { ...s, grade: pendingImport[String(s.id)].grade } : s))
    );
    showAlert({
      message: `${pendingCount} grade${pendingCount !== 1 ? 's were' : ' was'} imported into the table. ${pendingCount !== 1 ? 'They are' : 'It is'} not submitted yet: check the grades, then click Submit Grades to send them for admin approval.`,
      type: 'success',
    });
    endImportReview();
  };
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [historyGradeId, setHistoryGradeId] = useState<string | null>(null);
  const [historyEntries, setHistoryEntries] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const { showAlert } = useAlert();

  const openHistory = async (gradeId: string) => {
    setHistoryGradeId(gradeId);
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/admin/grades/history?gradeId=${gradeId}`);
      const result = await res.json();
      setHistoryEntries(result.success ? result.data || [] : []);
    } catch {
      setHistoryEntries([]);
    } finally {
      setLoadingHistory(false);
    }
  };
  const { showConfirm } = useConfirm();

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => {
        if (d.success && typeof d.settings?.passingThreshold === 'number') {
          setPassingThreshold(d.settings.passingThreshold);
        }
      })
      .catch(() => {});
  }, []);

  const statusSummary = useMemo(() => {
    return gradesData.reduce(
      (acc, s) => {
        if (s.status === 'approved') acc.approved++;
        else if (s.status === 'rejected') acc.rejected++;
        else if (s.status === 'pending') acc.pending++;
        else if (s.grade) acc.unsaved++;
        return acc;
      },
      { approved: 0, rejected: 0, pending: 0, unsaved: 0 }
    );
  }, [gradesData]);

  const updateGrade = (studentId: number, value: string) => {
    // Whole numbers 0–100 only: ignore keystrokes that aren't digits, cap at 100
    if (!/^\d*$/.test(value)) return;
    const clamped = value === '' ? '' : String(Math.min(100, Number(value)));
    setGradesData(prev =>
      prev.map(student =>
        student.id === studentId && student.status !== 'approved'
          ? { ...student, grade: clamped }
          : student
      )
    );
  };

  useEffect(() => {
    const storedTeacher = localStorage.getItem('teacher');
    if (!storedTeacher) { router.push('/login?role=teacher'); return; }
    try {
      setTeacher(JSON.parse(storedTeacher));
    } catch {
      localStorage.removeItem('teacher');
      router.push('/login?role=teacher');
    }
  }, [router]);

  useEffect(() => {
    if (teacher && teacher.id) fetchTeacherClasses();
  }, [teacher]);

  useEffect(() => {
    if (teacher && teacher.id && selectedClassId) {
      setGradesData([]);
      fetchGradesData();
    }
  }, [teacher, selectedClassId, refreshKey]);

  const fetchTeacherClasses = async () => {
    if (!teacher || !teacher.id) return;
    try {
      const [classRes, periodRes] = await Promise.all([
        fetch(`/api/teacher/classes?teacherId=${teacher.id}`),
        fetch('/api/admin/academic-periods'),
      ]);
      const classData = await classRes.json();
      if (classData.success && classData.classes) {
        setTeacherClasses(classData.classes);
        if (classData.classes.length > 0 && !selectedClassId) setSelectedClassId(classData.classes[0].id);
      }
      const periodData = await periodRes.json();
      if (periodData.success && periodData.data) {
        // Same date-driven pick as the server (lib/academic-period pickCurrentPeriod),
        // not the stale is_active flag — otherwise the form looks open but every save 423s.
        const current = periodData.data.find((p: any) => p.status === 'active');
        setGradingLocked(current ? !current.isGradingOpen : periodData.data.length > 0);
      }
    } catch (error) {
      console.error('Error fetching teacher classes:', error);
    }
  };

  const fetchGradesData = async () => {
    if (!teacher || !teacher.id || !selectedClassId) return;
    const subject = teacherClasses.find(c => c.id === selectedClassId)?.class_name;
    if (!subject) return;
    setIsLoadingData(true);
    try {
      const response = await fetch(
        `/api/teacher/grades?teacherId=${teacher.id}&classId=${selectedClassId}&subject=${encodeURIComponent(subject)}`
      );
      const data = await response.json();
      if (data.success && data.data) setGradesData(data.data);
    } catch (error) {
      console.error('Error fetching grades:', error);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleSaveGrades = async () => {
    if (!teacher || !teacher.id) {
      showAlert({ message: 'Teacher information not found', type: 'error' });
      return;
    }
    if (gradingLocked) {
      showAlert({ message: 'Grading period is locked. Contact your administrator.', type: 'error' });
      return;
    }
    if (missingGrades > 0) {
      showAlert({ message: `Please enter a grade for every student before submitting. ${missingGrades} student${missingGrades !== 1 ? 's have' : ' has'} no grade yet.`, type: 'warning' });
      return;
    }
    const submittable = gradesData.filter(s => s.status !== 'approved' && s.grade !== '');
    if (submittable.length === 0) {
      showAlert({ message: 'No new or updated grades to submit.', type: 'warning' });
      return;
    }
    setIsSavingGrades(true);
    try {
      const results = await Promise.all(
        submittable.map(async student => {
          try {
            const res = await fetch('/api/grades', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                studentId: student.id,
                subject: teacherClasses.find(c => c.id === selectedClassId)?.class_name || '',
                grade: Number(student.grade),
                teacherId: teacher.id,
                classId: selectedClassId,
              }),
            });
            return await res.json();
          } catch (err) {
            // Network down / server stopped / non-JSON reply: say so instead of a bare "failed"
            return { success: false, error: friendlyError(err, 'We could not save this grade. Please try again.') };
          }
        })
      );
      const failed = results.filter(r => !r.success);
      if (failed.length > 0) {
        const reason = failed.find(r => r.error)?.error;
        showAlert({ message: `${failed.length} grade(s) failed to save.${reason ? ` ${reason}` : ''}`, type: 'warning' });
        await fetchGradesData();
        endImportReview();
      } else {
        showAlert({ message: 'Grades submitted for admin approval!', type: 'success' });
        await fetchGradesData();
        endImportReview();
      }
    } catch (error) {
      console.error('Error saving grades:', error);
      showAlert({ message: 'Error saving grades. Please try again.', type: 'error' });
    } finally {
      setIsSavingGrades(false);
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let rows: string[][];
    try {
      rows = await readSheetFile(file);
    } catch {
      showAlert({ message: 'Could not read that file. Use a .xlsx or .csv file.', type: 'error' });
      return;
    }
    if (rows.length === 0) {
      showAlert({ message: 'The file appears to be empty.', type: 'warning' });
      return;
    }
    const plan = planGradeImport(rows, gradesData);
    if (!plan.found) {
      showAlert({
        message: `We could not find the LRN and grade columns in this file. The sheet needs a column named LRN (or Student Number) and a column named Grade (or Total Grade / Final Grade).${plan.seenColumns.length ? ` Columns found: ${plan.seenColumns.join(', ')}.` : ''}`,
        type: 'warning',
      });
      return;
    }
    const pending: Record<string, { grade: string; before: string }> = Object.fromEntries(
      plan.updates.map((u) => [String(u.id), { grade: u.grade, before: u.before }])
    );
    const { unmatched, outOfRange, blank, locked } = plan;

    // Preview only: the table's real grades change when the teacher presses Import
    setPendingImport(pending);
    setCsvSummary({ matched: Object.keys(pending).length, unmatched, outOfRange, blank, locked });
    // Make sure the rows to import are on screen: no search/filter hiding them, first page
    tc.clearFilters();
    tc.setPage(1);
  };

  const handleExportExcel = async () => {
    if (!teacher || gradesData.length === 0) {
      showAlert({ message: 'No grades data to export.', type: 'warning' });
      return;
    }
    const { downloadExcel } = await import('@/lib/export-excel');
    const selectedClass = teacherClasses.find(c => c.id === selectedClassId);
    const className = selectedClass ? selectedClass.class_name : 'Class';
    const generated = formatDate(new Date());
    await downloadExcel(`${className}_grades`, {
      title: [
        'STO. NIÑO DE PRAGA ACADEMY OF LA PAZ HOMES II, INC.',
        'STUDENT GRADES',
        `Class: ${className}`,
        `Generated: ${generated}`,
      ],
      columns: ['LRN', 'Student Name', 'Grade', 'Status'],
      colWidths: [20, 40, 14, 18],
      rows: gradesData.map(s => [s.studentId || '', s.name || '', s.grade || '', s.status || 'Not submitted']),
      headerColor: 'red',
    });
    showAlert({ message: 'Grades exported successfully!', type: 'success' });
  };

  const handleExportPDF = () => {
    if (!teacher || gradesData.length === 0) {
      showAlert({ message: 'No grades data to export.', type: 'warning' });
      return;
    }
    const selectedClass = teacherClasses.find(c => c.id === selectedClassId);
    const className = selectedClass ? selectedClass.class_name : 'Class';
    const generated = formatDate(new Date());

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text('STO. NIÑO DE PRAGA ACADEMY', 105, 15, { align: 'center' });
    doc.setFontSize(10); doc.setFont('helvetica', 'normal');
    doc.text('OF LA PAZ HOMES II, INC.', 105, 21, { align: 'center' });
    doc.setFontSize(13); doc.setFont('helvetica', 'bold');
    doc.text('STUDENT GRADES', 105, 30, { align: 'center' });
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text(`Class: ${className}`, 105, 37, { align: 'center' });
    doc.text(`Generated: ${generated}`, 105, 42, { align: 'center' });

    drawGenderTables(doc, gradesData, 46, rows => rows.map((s, i) => [i + 1, s.studentId || '', lastFirst(s) || s.name || '', s.grade || '', s.status || 'Not submitted']), {
      head: [['#', 'LRN', 'Student Name', 'Grade', 'Status']],
      theme: 'grid',
      headStyles: { fillColor: [153, 27, 27], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 3: { halign: 'center' }, 4: { halign: 'center' } },
      margin: { left: 15, right: 15 },
    });

    doc.save(`${className}_grades.pdf`);
    showAlert({ message: 'Grades exported successfully!', type: 'success' });
  };

  const liveRows = useMemo(() =>
    gradesData.map(g => {
      const grade = pendingImport[String(g.id)]?.grade ?? g.grade; // preview shows the file's grade
      return { ...g, grade, statusLabel: g.status || (grade ? 'unsaved' : '') };
    }),
    [gradesData, pendingImport]
  );
  const [orderSnapshot, setOrderSnapshot] = useState<Record<string, { grade: string; statusLabel: string }>>({});
  const freezeOrder = useCallback(
    () => setOrderSnapshot(Object.fromEntries(liveRows.map(r => [String(r.id), { grade: r.grade, statusLabel: r.statusLabel }]))),
    [liveRows]
  );
  // Re-take the snapshot when rows are (re)loaded or an import preview starts/ends, not on each keystroke
  const loadKey = `${selectedClassId}|${gradesData.map(g => `${g.id}:${g.status}`).join(',')}|${pendingCount}`;
  useEffect(freezeOrder, [loadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const flatGrades = useMemo<FlatGradeRow[]>(() =>
    liveRows.map(r => {
      const snap = orderSnapshot[String(r.id)];
      return { ...r, sortGrade: snap?.grade ?? r.grade, sortStatus: snap?.statusLabel ?? r.statusLabel };
    }),
    [liveRows, orderSnapshot]
  );
  const sortBy = (key: string) => { freezeOrder(); tc.toggleSort(key); };

  // Every student who isn't approved yet needs a grade before Submit (approved ones are final)
  const missingGrades = gradesData.filter(s => s.status !== 'approved' && String(s.grade ?? '').trim() === '').length;

  const isImported = useCallback((id: string | number) => String(id) in pendingImport, [pendingImport]);
  const tc = useTableControls(flatGrades, {
    searchFields: ['name', 'studentId'],
    defaultSort: { key: 'name', dir: 'asc' },
    pageSize: 25,
    pinFirst: (row) => isImported(row.id),
  });

  // Reset table state when class changes
  useEffect(() => {
    tc.clearFilters();
    tc.setPage(1);
    endImportReview();
  }, [selectedClassId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!teacher) return null;

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">Student Grades Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">View and update student grades for your classes</p>
        </div>
        <div className="p-5 space-y-5">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Label htmlFor="class-select" className="text-sm font-medium text-gray-700 whitespace-nowrap">
                Class:
              </Label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger id="class-select" className="w-64 h-8 text-sm">
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {teacherClasses.map(classItem => (
                    <SelectItem key={classItem.id} value={classItem.id}>
                      {classItem.class_name} - {classItem.grade_level || ''} {classItem.section || ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedClassId && gradesData.length > 0 && (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <input
                    className="pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900/10 bg-white w-48"
                    placeholder="Search student..."
                    value={tc.search}
                    onChange={e => tc.setSearch(e.target.value)}
                  />
                </div>
                <Select
                  value={tc.filters['sortStatus'] || 'all'}
                  onValueChange={v => { freezeOrder(); tc.setFilter('sortStatus', v === 'all' ? '' : v); }}
                >
                  <SelectTrigger className="w-36 h-8 text-sm">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="unsaved">Unsaved</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}

            {selectedClassId && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <span className="text-sm text-gray-500">Subject:</span>
                <span className="text-sm font-medium text-gray-900">
                  {teacherClasses.find(c => c.id === selectedClassId)?.class_name || '—'}
                </span>
                {gradesData.length > 0 && (
                  <>
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".xlsx,.csv,text/csv"
                      className="hidden"
                      onChange={handleImportCsv}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={gradingLocked}
                      onClick={() => csvInputRef.current?.click()}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Import Excel/CSV
                    </Button>
                    <ExportDropdown size="sm" onPDF={handleExportPDF} onExcel={handleExportExcel} />
                    {/* Up top, not below the table: teachers typed grades and never scrolled to submit */}
                    {missingGrades > 0 && !gradingLocked && (
                      <span className="text-xs font-medium text-amber-700">
                        {missingGrades} student{missingGrades !== 1 ? 's' : ''} without a grade
                      </span>
                    )}
                    <Button
                      size="sm"
                      onClick={handleSaveGrades}
                      disabled={isSavingGrades || gradingLocked || pendingCount > 0 || missingGrades > 0}
                      title={
                        gradingLocked ? 'Grading period is locked'
                        : pendingCount > 0 ? 'Click Import (or Cancel) for the file first'
                        : missingGrades > 0 ? `Enter a grade for every student first (${missingGrades} missing)`
                        : undefined
                      }
                      className="bg-primary hover:bg-primary/90 text-white disabled:opacity-50"
                    >
                      {isSavingGrades ? (
                        <>
                          <Save className="w-4 h-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : gradingLocked ? (
                        <>
                          <Lock className="w-4 h-4 mr-2" />
                          Grading Locked
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Submit Grades
                        </>
                      )}
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>

          {gradingLocked && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
              <Lock className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800">Grading Period is Locked</p>
                <p className="text-xs text-red-600 mt-0.5">
                  Grade submission is currently disabled by the administrator. You can still view existing grades.
                </p>
              </div>
            </div>
          )}

          {isLoadingData ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-900 border-t-transparent mx-auto" />
              <p className="mt-3 text-sm text-gray-500">Loading grades data...</p>
            </div>
          ) : gradesData.length === 0 ? (
            <div className="text-center py-12">
              <GraduationCap className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-600 mb-1">No students enrolled in this class</p>
              <p className="text-sm text-gray-400">Students must be enrolled through the admin panel</p>
            </div>
          ) : (
            <>
              {csvSummary && (
                <div className="flex items-start gap-3 text-sm bg-blue-50 border-2 border-blue-400 rounded-lg px-3 py-2.5">
                  <Upload className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="flex-1 text-blue-800">
                    {csvSummary.matched > 0 ? (
                      <p>
                        <strong>{csvSummary.matched}</strong> grade{csvSummary.matched !== 1 ? 's' : ''} from the file {csvSummary.matched !== 1 ? 'are' : 'is'} ready to import.
                        {' '}{csvSummary.matched !== 1 ? 'They are' : 'It is'} listed first and highlighted in blue below, with the current grade.
                        {' '}Click <strong>Import</strong> to put {csvSummary.matched !== 1 ? 'them' : 'it'} in the table, or Cancel to leave the table as it is.
                        {' '}Nothing is saved or submitted yet.
                      </p>
                    ) : (
                      <p>No grades could be imported from this file.</p>
                    )}
                    {csvSummary.blank > 0 && (
                      <p className="text-blue-700/80 mt-1">
                        {csvSummary.blank} student{csvSummary.blank !== 1 ? 's' : ''} in the file {csvSummary.blank !== 1 ? 'have' : 'has'} no grade yet. {csvSummary.blank !== 1 ? 'They stay' : 'It stays'} as {csvSummary.blank !== 1 ? 'they are' : 'it is'}.
                      </p>
                    )}
                    {csvSummary.unmatched.length > 0 && (
                      <p className="text-amber-700 mt-1">
                        Not found in this class: {csvSummary.unmatched.join(', ')}
                      </p>
                    )}
                    {csvSummary.outOfRange.length > 0 && (
                      <p className="text-red-700 mt-1">
                        Skipped (grade must be a whole number 0-100): {csvSummary.outOfRange.join(', ')}
                      </p>
                    )}
                    {csvSummary.locked.length > 0 && (
                      <div className="text-amber-800 mt-1">
                        <p className="flex items-center gap-1 font-medium"><Lock className="w-3.5 h-3.5" /> Not imported: already approved, so the grade is final</p>
                        <ul className="list-disc pl-5">
                          {csvSummary.locked.map((l) => (
                            <li key={l.studentId}>{l.name} ({l.studentId}): approved grade is {l.current}, the file has {l.file}</li>
                          ))}
                        </ul>
                        <p className="text-xs mt-0.5">Only the admin can return an approved grade for editing (Grade Approvals › Return to teacher).</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {csvSummary.matched > 0 && (
                      <Button type="button" size="sm" onClick={applyImport} className="bg-blue-600 hover:bg-blue-700 text-white">
                        Import {csvSummary.matched} grade{csvSummary.matched !== 1 ? 's' : ''}
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="outline" onClick={endImportReview}>
                      {csvSummary.matched > 0 ? 'Cancel' : 'Close'}
                    </Button>
                  </div>
                </div>
              )}

              {/* Status Summary Banner */}
              {(statusSummary.approved > 0 || statusSummary.rejected > 0 || statusSummary.pending > 0) && (
                <div className="flex flex-wrap gap-4 p-3 bg-gray-50 rounded-lg border border-gray-200 text-sm">
                  {statusSummary.approved > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-green-700 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      {statusSummary.approved} Approved
                    </span>
                  )}
                  {statusSummary.pending > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                      <Clock className="w-4 h-4" />
                      {statusSummary.pending} Pending review
                    </span>
                  )}
                  {statusSummary.rejected > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                      <XCircle className="w-4 h-4" />
                      {statusSummary.rejected} Rejected — update and resubmit
                    </span>
                  )}
                </div>
              )}

              {/* Grades Table */}
              <div className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                <table className="w-full min-w-[550px]">
                  <thead>
                    <tr className="bg-gray-50">
                      <SortHeader label="Student Name" sortKey="name"       currentSort={tc.sort} onSort={sortBy} className="pl-4" />
                      <SortHeader label="LRN"          sortKey="studentId"  currentSort={tc.sort} onSort={sortBy} />
                      <SortHeader label="Grade"        sortKey="sortGrade"  currentSort={tc.sort} onSort={sortBy} />
                      <SortHeader label="Status"       sortKey="sortStatus" currentSort={tc.sort} onSort={sortBy} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {tc.rows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-8 text-gray-400">No students match your search.</td>
                      </tr>
                    ) : (
                      tc.rows.map(student => {
                        const cfg = student.status ? STATUS_CONFIG[student.status] : null;
                        const isApproved = student.status === 'approved';
                        const wasImported = isImported(student.id);
                        const before = pendingImport[String(student.id)]?.before;
                        return (
                          <tr
                            key={student.id}
                            className={wasImported ? 'bg-blue-50 shadow-[inset_4px_0_0_0_#2563eb]' : cfg ? cfg.rowClass : 'hover:bg-gray-50'}
                          >
                            <td className="px-4 py-2.5 pl-4 text-sm font-medium text-gray-900">{student.name}</td>
                            <td className="px-4 py-2.5">
                              <span className="font-mono text-[12px] text-gray-500">{student.studentId}</span>
                            </td>
                            <td className="px-4 py-2.5 w-44">
                              {isApproved ? (
                                <span className={`font-semibold text-sm ${parseFloat(student.grade) >= passingThreshold ? 'text-yellow-700' : 'text-red-700'}`}>
                                  {student.grade}
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={3}
                                    value={student.grade}
                                    onChange={e => updateGrade(student.id, e.target.value)}
                                    disabled={gradingLocked}
                                    readOnly={wasImported}
                                    className={`text-center h-8 text-sm ${
                                      gradingLocked
                                        ? 'bg-gray-50 text-gray-400 cursor-not-allowed'
                                        : wasImported
                                          ? 'bg-white border-blue-500 ring-2 ring-blue-400 font-bold text-blue-900'
                                        : student.status === 'rejected'
                                          ? 'bg-red-50 text-red-900'
                                          : student.status === 'pending'
                                            ? 'bg-amber-50 text-amber-900'
                                            : ''
                                    }`}
                                    placeholder="—"
                                  />
                                  {student.grade !== '' && !isNaN(parseFloat(student.grade)) && (
                                    <span
                                      className={`text-[10px] font-semibold shrink-0 ${
                                        parseFloat(student.grade) >= passingThreshold ? 'text-green-600' : 'text-red-500'
                                      }`}
                                    >
                                      {parseFloat(student.grade) >= passingThreshold ? 'PASSED' : 'FAILED'}
                                    </span>
                                  )}
                                </div>
                              )}
                              {wasImported && !isApproved && (
                                <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-blue-700">
                                  <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">To import</span>
                                  {before === student.grade ? 'no change' : before ? `replaces ${before}` : 'new grade'}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              {cfg ? (
                                <span className="inline-flex items-center gap-1.5 text-sm">
                                  <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                  <span className="text-gray-700">{cfg.label}</span>
                                  {student.reviewedAt && isApproved && (
                                    <span className="ml-1 text-xs text-gray-400">
                                      {formatDate(student.reviewedAt)}
                                    </span>
                                  )}
                                  {student.gradeId && (
                                    <button
                                      type="button"
                                      onClick={() => openHistory(student.gradeId!)}
                                      className="ml-1 text-xs text-gray-400 underline hover:text-gray-700"
                                    >
                                      History
                                    </button>
                                  )}
                                </span>
                              ) : (
                                <span className="text-gray-300">—</span>
                              )}
                              {student.status === 'rejected' && student.rejectionReason && (
                                <p className="mt-0.5 text-xs text-red-700">Reason: {student.rejectionReason}</p>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                </div>
                {tc.pageCount > 1 && (
                  <div className="px-4 py-2.5 border-t border-gray-100">
                    <Pagination
                      page={tc.page}
                      pageCount={tc.pageCount}
                      totalCount={tc.totalCount}
                      filteredCount={tc.filteredCount}
                      pageSize={tc.pageSize}
                      onPageChange={tc.setPage}
                      onPageSizeChange={tc.setPageSize}
                    />
                  </div>
                )}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-green-50 inline-block border border-green-200" />
                  Approved — read-only, finalized by admin
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-50 inline-block border border-amber-200" />
                  Pending — awaiting admin review
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-red-50 inline-block border border-red-200" />
                  Rejected — update and resubmit
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <Dialog open={!!historyGradeId} onOpenChange={(open) => !open && setHistoryGradeId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-gray-900 flex items-center gap-2">
              <History className="h-4 w-4 text-gray-400" />
              Grade History
            </DialogTitle>
          </DialogHeader>
          {loadingHistory ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-800 rounded-full animate-spin" />
            </div>
          ) : historyEntries.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">No review history yet.</p>
          ) : (
            <div className="divide-y divide-gray-100 max-h-[60vh] overflow-y-auto">
              {historyEntries.map((h) => {
                const cfg = STATUS_CONFIG[h.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending;
                const reviewer = Array.isArray(h.reviewer) ? h.reviewer[0] : h.reviewer;
                return (
                  <div key={h.id} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        {h.status === 'pending' ? 'Submitted' : cfg.label}
                      </span>
                      <span className="text-xs text-gray-400">
                        {formatDateTime(h.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mt-1.5">
                      Grade: <span className="font-semibold">{h.grade_value}</span>
                      {reviewer && (
                        <span className="text-gray-400"> · by {reviewer.first_name} {reviewer.last_name}</span>
                      )}
                    </p>
                    {h.rejection_reason && (
                      <p className="text-sm text-gray-500 mt-1 bg-gray-50 rounded-lg px-3 py-2">{h.rejection_reason}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryGradeId(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
