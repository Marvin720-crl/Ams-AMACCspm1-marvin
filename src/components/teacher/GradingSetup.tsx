
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';

import {
  getSubjectsAction,
  getGradingWeightsAction,
  updateGradingWeightsAction,
  getEnrollmentsAction,
  getUsersAction,
  getAttendancesAction,
  getClassworksAction,
  getSubmissionsAction
} from '@/app/actions/dbActions';

import {
  Subject,
  GradingWeights,
  Attendance
} from '@/utils/storage';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from '@/components/ui/card';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from '@/components/ui/tabs';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

import {
  Loader2,
  Save,
  Download,
  AlertCircle
} from 'lucide-react';

import { toast } from 'sonner';

export default function GradingSetup() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [weights, setWeights] = useState<GradingWeights | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [allSubjects, allWeights] = await Promise.all([
        getSubjectsAction(),
        getGradingWeightsAction()
      ]);
      const teacherSubjects = allSubjects.filter(s => s.teacherId === user.id);
      setSubjects(teacherSubjects);
      if (teacherSubjects.length > 0) {
        handleSelectSubject(teacherSubjects[0], allWeights);
      }
    } catch (e) {
      toast.error("Failed to load grading settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSubject = async (subject: Subject, allWeights?: GradingWeights[]) => {
    setSelectedSubject(subject);
    const weightsList = allWeights || await getGradingWeightsAction();
    const found = weightsList.find(w => w.subjectId === subject.id);
    const activeWeights = found || {
      subjectId: subject.id,
      attendance: 15,
      activities: 20,
      quizzes: 20,
      performance: 25,
      finalOutput: 20,
      lateMultiplier: 50,
      absentMultiplier: 0
    };
    setWeights(activeWeights);
    loadStudentsPerformance(subject.id, activeWeights);
  };

  const loadStudentsPerformance = async (subjectId: string, activeWeights: GradingWeights) => {
    const [enrollments, users, attendances, classworks, submissions] = await Promise.all([
      getEnrollmentsAction(),
      getUsersAction(),
      getAttendancesAction(),
      getClassworksAction(),
      getSubmissionsAction()
    ]);

    const enrolledIds = enrollments
      .filter(e => e.subjectId === subjectId && e.status === 'approved')
      .map(e => e.studentId);

    const enrolledStudents = users.filter(u => enrolledIds.includes(u.id));
    const subjectClassworks = classworks.filter(cw => cw.subjectId === subjectId && cw.status === 'published');
    const subjectAttendances = attendances.filter(a => a.subjectId === subjectId);
    
    const uniqueDays = Array.from(new Set(subjectAttendances.map(a => a.date.split('T')[0])));
    const totalClassMeetings = uniqueDays.length || 1;

    const results = enrolledStudents.map(student => {
      const studentAttendances = attendances.filter(a => a.studentId === student.id && a.subjectId === subjectId);
      const studentSubmissions = submissions.filter(s => s.studentId === student.id);

      const lateVal = activeWeights.lateMultiplier ?? 50;
      
      const attendedDaysList = studentAttendances.filter(a => a.status !== 'absent');
      const uniqueAttendedDays = new Set(attendedDaysList.map(a => a.date.split('T')[0]));
      
      let attPoints = 0;
      uniqueAttendedDays.forEach(dayStr => {
          const recordsForDay = attendedDaysList.filter(a => a.date.startsWith(dayStr));
          const hasPresent = recordsForDay.some(r => r.status === 'present');
          if (hasPresent) attPoints += 1;
          else attPoints += (lateVal / 100);
      });

      const attendanceScore = (attPoints / totalClassMeetings) * 100;

      const computeAverage = (type: string) => {
        const tasks = subjectClassworks.filter(cw => cw.type === type);
        if (tasks.length === 0) return 0;
        let totalEarned = 0, totalPossible = 0;
        tasks.forEach(task => {
          // Check if student is EXEMPTED from this task
          const isExempted = task.exemptedStudentIds?.includes(student.id);
          
          if (isExempted) {
            totalEarned += task.totalPoints || 100;
          } else {
            const sub = studentSubmissions.find(s => s.classworkId === task.id);
            totalEarned += sub?.grade || 0;
          }
          totalPossible += task.totalPoints || 100;
        });
        return totalPossible > 0 ? (totalEarned / totalPossible) * 100 : 0;
      };

      return {
        ...student,
        attendanceScore,
        activityScore: computeAverage('activity'),
        quizScore: computeAverage('quiz'),
        performanceScore: computeAverage('performance'),
        finalOutputScore: computeAverage('final_output')
      };
    });

    setStudents(results);
  };

  const handleSaveWeights = async () => {
    if (!weights) return;
    const total = (weights.attendance || 0) + (weights.activities || 0) + (weights.quizzes || 0) + (weights.performance || 0) + (weights.finalOutput || 0);
    if (total !== 100) {
      toast.error(`Invalid total (${total}%). Categories must equal 100%.`);
      return;
    }
    setIsSaving(true);
    try {
      await updateGradingWeightsAction(weights);
      toast.success("Grading system deployed");
      if (selectedSubject) loadStudentsPerformance(selectedSubject.id, weights);
    } catch (e) {
      toast.error("Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const computeFinalGrade = (student: any) => {
    if (!weights) return 0;
    const total = (
      (student.attendanceScore * ((weights.attendance || 0) / 100)) +
      (student.activityScore * ((weights.activities || 0) / 100)) +
      (student.quizScore * ((weights.quizzes || 0) / 100)) +
      (student.performanceScore * ((weights.performance || 0) / 100)) +
      (student.finalOutputScore * ((weights.finalOutput || 0) / 100))
    );
    return Number(total.toFixed(2));
  };

  const getGradeScale = (score: number) => {
    if (score >= 97) return '1.00';
    if (score >= 94) return '1.25';
    if (score >= 91) return '1.50';
    if (score >= 88) return '1.75';
    if (score >= 85) return '2.00';
    if (score >= 82) return '2.25';
    if (score >= 79) return '2.50';
    if (score >= 76) return '2.75';
    if (score >= 75) return '3.00';
    return '5.00';
  };

  useEffect(() => { loadData(); }, [user]);

  if (loading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin text-primary" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-4xl font-black text-primary uppercase tracking-tighter leading-none">Grading Console</h1>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-2">Evaluation & Weight Configuration</p>
        </div>
        <div className="w-full md:w-80">
          <Select value={selectedSubject?.id} onValueChange={v => handleSelectSubject(subjects.find(s => s.id === v)!)}>
            <SelectTrigger className="h-14 rounded-2xl border-primary/10 shadow-sm font-bold text-sm"><SelectValue placeholder="Select Course Load" /></SelectTrigger>
            <SelectContent className="rounded-2xl">{subjects.map(s => <SelectItem key={s.id} value={s.id} className="font-bold">{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="weights" className="w-full">
        <TabsList className="bg-white border-2 border-primary/5 h-14 p-1.5 rounded-full mb-8 inline-flex">
          <TabsTrigger value="weights" className="rounded-full font-black uppercase text-[10px] tracking-widest px-8 data-[state=active]:bg-primary data-[state=active]:text-white">Weight Distribution</TabsTrigger>
          <TabsTrigger value="performance" className="rounded-full font-black uppercase text-[10px] tracking-widest px-8 data-[state=active]:bg-primary data-[state=active]:text-white">Live Grade Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="weights" className="mt-0">
          <Card className="rounded-[3rem] border-none shadow-2xl overflow-hidden bg-white">
            <div className="h-3 bg-primary" />
            <CardHeader className="p-10 pb-6">
              <CardTitle className="text-2xl font-black uppercase tracking-tight">WEIGHT CONFIGURATION</CardTitle>
              <CardDescription className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Define grading system for {selectedSubject?.name}</CardDescription>
            </CardHeader>
            <CardContent className="p-10 pt-0 space-y-12">
              {weights && (
                <div className="space-y-10">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Attendance</Label>
                      <Input type="number" value={weights.attendance ?? ''} onChange={e => setWeights({ ...weights, attendance: parseInt(e.target.value) || 0 } as any)} className="h-14 rounded-2xl border-primary/10 font-black text-xl text-center bg-primary/[0.02]" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Activities</Label>
                      <Input type="number" value={weights.activities ?? ''} onChange={e => setWeights({ ...weights, activities: parseInt(e.target.value) || 0 } as any)} className="h-14 rounded-2xl border-primary/10 font-black text-xl text-center bg-primary/[0.02]" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Quizzes</Label>
                      <Input type="number" value={weights.quizzes ?? ''} onChange={e => setWeights({ ...weights, quizzes: parseInt(e.target.value) || 0 } as any)} className="h-14 rounded-2xl border-primary/10 font-black text-xl text-center bg-primary/[0.02]" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Performance</Label>
                      <Input type="number" value={weights.performance ?? ''} onChange={e => setWeights({ ...weights, performance: parseInt(e.target.value) || 0 } as any)} className="h-14 rounded-2xl border-primary/10 font-black text-xl text-center bg-primary/[0.02]" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">FinalOutput</Label>
                      <Input type="number" value={weights.finalOutput ?? ''} onChange={e => setWeights({ ...weights, finalOutput: parseInt(e.target.value) || 0 } as any)} className="h-14 rounded-2xl border-primary/10 font-black text-xl text-center bg-primary/[0.02]" />
                    </div>
                  </div>

                  <div className="p-8 bg-muted/20 rounded-[2.5rem] border-2 border-primary/5 space-y-8">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><AlertCircle size={18} /></div>
                      <h3 className="font-black text-sm uppercase tracking-widest text-foreground">Attendance Policy Rules</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">LATE MULTIPLIER (%)</Label>
                        <div className="flex items-center gap-4">
                          <Input type="number" min="0" max="100" value={weights.lateMultiplier ?? ''} onChange={e => setWeights({ ...weights, lateMultiplier: parseInt(e.target.value) || 0 } as any)} className="h-12 w-24 rounded-xl border-primary/10 font-bold text-center" />
                          <p className="text-xs font-medium text-muted-foreground leading-relaxed">Student gets <span className="font-black text-primary">{weights.lateMultiplier ?? 0}%</span> credit for "Late" marks.</p>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">ABSENT MULTIPLIER (%)</Label>
                        <div className="flex items-center gap-4">
                          <Input type="number" min="0" max="100" value={weights.absentMultiplier ?? ''} onChange={e => setWeights({ ...weights, absentMultiplier: parseInt(e.target.value) || 0 } as any)} className="h-12 w-24 rounded-xl border-primary/10 font-bold text-center" />
                          <p className="text-xs font-medium text-muted-foreground leading-relaxed">Student gets <span className="font-black text-primary">{weights.absentMultiplier ?? 0}%</span> credit for "Absent" marks.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex justify-end pt-6">
                <Button onClick={handleSaveWeights} disabled={isSaving} className="h-16 px-12 rounded-2xl bg-primary text-white font-black uppercase text-xs tracking-[0.2em] shadow-2xl shadow-primary/20 transition-all active:scale-95 gap-3">
                  {isSaving ? <Loader2 className="animate-spin h-5 w-5" /> : <Save size={20} />}
                  Deploy Grading Protocol
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="mt-0">
          <Card className="rounded-[3rem] border-none shadow-2xl overflow-hidden bg-white">
            <div className="h-3 bg-primary" />
            <CardHeader className="p-10 flex flex-row justify-between items-center border-b border-primary/5">
              <div>
                <CardTitle className="text-2xl font-black uppercase tracking-tight text-primary">Live Grade Ledger</CardTitle>
                <CardDescription className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Automated computation based on active weights</CardDescription>
              </div>
              <Button variant="outline" onClick={() => window.print()} className="rounded-full h-12 px-6 font-black uppercase text-[10px] tracking-widest gap-2 border-primary/10"><Download size={16} />Export Ledger</Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto no-scrollbar">
              <table className="w-full">
                <thead>
                  <tr className="bg-primary/5 border-b border-primary/5">
                    <th className="py-6 px-10 text-left font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">Identified Student</th>
                    <th className="py-6 text-center font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">Attendance</th>
                    <th className="py-6 text-center font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">Activities</th>
                    <th className="py-6 text-center font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">Quiz</th>
                    <th className="py-6 text-center font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">Performance</th>
                    <th className="py-6 text-center font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground">FinalOutput</th>
                    <th className="py-6 px-10 text-right font-black uppercase text-[10px] tracking-[0.2em] text-primary">Final Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-primary/5">
                  {students.map(student => {
                    const total = computeFinalGrade(student);
                    return (
                      <tr key={student.id} className="hover:bg-primary/[0.02] transition-colors">
                        <td className="py-6 px-10">
                          <div className="font-black text-foreground uppercase tracking-tight">{student.name}</div>
                          <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{student.id}</div>
                        </td>
                        <td className="text-center font-bold text-slate-600">{student.attendanceScore.toFixed(0)}%</td>
                        <td className="text-center font-bold text-slate-600">{student.activityScore.toFixed(0)}%</td>
                        <td className="text-center font-bold text-slate-600">{student.quizScore.toFixed(0)}%</td>
                        <td className="text-center font-bold text-slate-600">{student.performanceScore.toFixed(0)}%</td>
                        <td className="text-center font-bold text-slate-600">{student.finalOutputScore.toFixed(0)}%</td>
                        <td className="py-6 px-10 text-right">
                          <div className="flex flex-col items-end">
                            <span className="text-2xl font-black text-primary tracking-tighter">{total}%</span>
                            <span className="text-sm font-black text-accent">{getGradeScale(total)}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
