
'use client';

import React, { useState, useEffect } from 'react';
import { Classwork, Submission, User, Enrollment, QuizAnswer } from '@/utils/storage';
import { getSubmissionsAction, getUsersAction, getEnrollmentsAction, updateSubmissionAction } from '@/app/actions/dbActions';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, User as UserIcon, Download, Send, CheckCircle2, AlertCircle, FileText, ListTodo, Edit3 } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from "@/components/ui/label";
import { cn } from '@/lib/utils';

interface SubmissionsViewProps {
  classwork: Classwork;
  onBack: () => void;
}

type StudentWithSubmission = {
  student: User;
  submission: Submission | null;
};

export default function SubmissionsView({ classwork, onBack }: SubmissionsViewProps) {
  const [studentsWithSubmissions, setStudentsWithSubmissions] = useState<StudentWithSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Grading states
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [questionScores, setQuestionScores] = useState<Record<string, Record<string, string>>>({}); // submissionId -> questionId -> score

  useEffect(() => {
    loadSubmissions();
  }, [classwork]);

  const loadSubmissions = async () => {
    setLoading(true);
    const [allSubmissions, allUsers, allEnrollments] = await Promise.all([
      getSubmissionsAction(),
      getUsersAction(),
      getEnrollmentsAction()
    ]);

    const enrolledStudents = allEnrollments
      .filter(en => en.subjectId === classwork.subjectId && en.status === 'approved')
      .map(en => allUsers.find(u => u.id === en.studentId))
      .filter((u): u is User => !!u);
      
    const classworkSubmissions = allSubmissions.filter(sub => sub.classworkId === classwork.id);

    const combinedData = enrolledStudents.map(student => {
      const submission = classworkSubmissions.find(s => s.studentId === student.id) || null;
      return { student, submission };
    });
    
    const initialGrades: Record<string, string> = {};
    const initialFeedbacks: Record<string, string> = {};
    const initialQuestionScores: Record<string, Record<string, string>> = {};

    combinedData.forEach(({ submission }) => {
        if(submission?.id) {
            initialGrades[submission.id] = submission.grade?.toString() || '';
            initialFeedbacks[submission.id] = submission.feedback || '';
            
            if (submission.quizAnswers) {
              const qScores: Record<string, string> = {};
              submission.quizAnswers.forEach(ans => {
                qScores[ans.questionId] = ans.earnedPoints?.toString() || '0';
              });
              initialQuestionScores[submission.id] = qScores;
            }
        }
    });

    setGrades(initialGrades);
    setFeedbacks(initialFeedbacks);
    setQuestionScores(initialQuestionScores);
    setStudentsWithSubmissions(combinedData);
    setLoading(false);
  };

  const handleUpdateQuestionScore = (subId: string, qId: string, val: string) => {
    setQuestionScores(prev => {
      const currentSubScores = { ...(prev[subId] || {}) };
      currentSubScores[qId] = val;
      
      // Calculate new total automatically
      const total = Object.values(currentSubScores).reduce((sum, s) => sum + (parseFloat(s) || 0), 0);
      setGrades(g => ({ ...g, [subId]: total.toString() }));
      
      return { ...prev, [subId]: currentSubScores };
    });
  };
  
  const handleGradeSubmission = async (submissionId: string) => {
    const grade = grades[submissionId];
    const feedback = feedbacks[submissionId];
    const qScores = questionScores[submissionId] || {};
    
    if(!grade) {
        toast.warning("Please enter a final grade.");
        return;
    }

    try {
        // Map scores back to answers array
        const submission = studentsWithSubmissions.find(s => s.submission?.id === submissionId)?.submission;
        const updatedQuizAnswers = submission?.quizAnswers?.map(ans => ({
          ...ans,
          earnedPoints: parseFloat(qScores[ans.questionId] || '0')
        }));

        await updateSubmissionAction(submissionId, {
            grade: parseFloat(grade),
            feedback: feedback,
            quizAnswers: updatedQuizAnswers,
            status: 'graded'
        });
        toast.success("Evaluation finalized and transmitted to student.");
        loadSubmissions();
    } catch (e) {
        toast.error("Grading synchronization failed.");
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-primary h-10 w-10" /></div>;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-20 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <Button variant="ghost" onClick={onBack} className="mb-4 hover:bg-primary/5 rounded-full">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Load
          </Button>
          <h2 className="text-4xl font-black text-primary uppercase tracking-tighter leading-none">{classwork.title}</h2>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-2">Instructional Evaluation Console</p>
        </div>
        <div className="bg-primary/5 px-8 py-4 rounded-[2rem] border-2 border-primary/10">
          <p className="text-[10px] font-black text-primary uppercase tracking-widest">COMPUTED MAX POINTS</p>
          <p className="text-3xl font-black text-primary leading-none mt-1">{classwork.totalPoints} PTS</p>
        </div>
      </div>

      <div className="space-y-10">
        {studentsWithSubmissions.map(({ student, submission }) => {
          const isGraded = submission?.status === 'graded';
          const subId = submission?.id || '';
          
          return (
            <div key={student.id} className="bg-white rounded-[3rem] border border-primary/5 shadow-xl overflow-hidden group transition-all hover:shadow-2xl">
              {/* Submission Header */}
              <div className="p-8 md:p-10 bg-primary/5 border-b border-primary/5 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                  <div className="h-20 w-20 rounded-[1.5rem] bg-white border-4 border-primary/10 flex items-center justify-center overflow-hidden shadow-lg rotate-2 group-hover:rotate-0 transition-transform">
                    {student.profilePic ? (
                      <img src={student.profilePic} className="h-full w-full object-cover" alt={student.name}/>
                    ) : (
                      <UserIcon className="text-primary/40 h-10 w-10" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-black text-2xl text-primary uppercase tracking-tight leading-none">{student.name}</h3>
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.3em] mt-2">USN: {student.id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {submission ? (
                    <Badge className={cn(
                      "px-6 py-2 rounded-full font-black text-[10px] uppercase tracking-widest border-none shadow-lg",
                      isGraded ? "bg-green-500 text-white" : "bg-amber-500 text-white animate-pulse"
                    )}>
                      {isGraded ? "GRADE FINALIZED" : "PENDING REVIEW"}
                    </Badge>
                  ) : (
                    <Badge variant="ghost" className="text-muted-foreground font-black text-[10px] uppercase tracking-widest opacity-40">NO SUBMISSION DETECTED</Badge>
                  )}
                </div>
              </div>

              {submission && (
                <div className="p-10 space-y-12">
                  {/* Submission Context */}
                  <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                    <CheckCircle2 size={12} className="text-primary" />
                    TRANSMITTED: {format(new Date(submission.submittedAt), "MMMM do, yyyy • h:mm a")}
                  </div>

                  {/* NATIVE QUIZ ANSWERS */}
                  {classwork.submissionType === 'quiz' && submission.quizAnswers && (
                    <div className="space-y-8">
                      <div className="flex items-center gap-3 px-2">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><ListTodo size={16} /></div>
                        <h4 className="font-black text-xs uppercase tracking-widest text-primary">NATIVE QUIZ EVALUATION</h4>
                      </div>

                      <div className="space-y-6">
                        {classwork.questions?.map((q, idx) => {
                          const studentAns = submission.quizAnswers?.find(a => a.questionId === q.id);
                          const isCorrect = q.type === 'mcq' && q.correctAnswer === studentAns?.value;
                          const subId = submission.id;
                          
                          return (
                            <div key={q.id} className="p-8 bg-muted/10 rounded-[2.5rem] border-2 border-primary/5 space-y-6">
                              <div className="flex justify-between items-start">
                                <div>
                                  <p className="text-[9px] font-black uppercase text-primary/40 tracking-widest mb-1">Question Component #{idx + 1}</p>
                                  <h5 className="font-black text-lg uppercase tracking-tight text-foreground">{q.text}</h5>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <Label className="text-[9px] font-black uppercase text-primary/40 block mb-1">ALLOCATED</Label>
                                    <Input 
                                      type="number" 
                                      value={questionScores[subId]?.[q.id] || '0'} 
                                      onChange={e => handleUpdateQuestionScore(subId, q.id, e.target.value)}
                                      disabled={isGraded}
                                      className="h-10 w-24 text-center font-black rounded-xl border-primary/10 bg-white"
                                    />
                                  </div>
                                  <span className="text-xl font-black text-primary/20 pt-4">/ {q.points}</span>
                                </div>
                              </div>

                              <div className="bg-white p-6 rounded-2xl shadow-inner space-y-4">
                                <div>
                                  <p className="text-[9px] font-black uppercase text-primary/40 tracking-widest mb-2">STUDENT RESPONSE</p>
                                  <p className={cn(
                                    "font-bold text-sm",
                                    q.type === 'mcq' ? (isCorrect ? "text-green-600" : "text-red-600") : "text-foreground"
                                  )}>
                                    {studentAns?.value || <span className="italic opacity-40">No response recorded.</span>}
                                  </p>
                                </div>
                                
                                {q.type === 'mcq' && (
                                  <div className="pt-4 border-t border-primary/5 flex items-center justify-between">
                                    <p className="text-[9px] font-black uppercase text-green-600/60 tracking-widest">
                                      SYSTEM KEY: {q.correctAnswer}
                                    </p>
                                    {isCorrect ? (
                                      <Badge className="bg-green-500 text-white font-black text-[8px] tracking-widest">AUTO-CHECK: CORRECT</Badge>
                                    ) : (
                                      <Badge variant="destructive" className="font-black text-[8px] tracking-widest">AUTO-CHECK: INCORRECT</Badge>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* FILE SUBMISSION ASSETS */}
                  {classwork.submissionType === 'file' && (
                    <div className="space-y-10">
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 px-2">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><FileText size={16} /></div>
                          <h4 className="font-black text-xs uppercase tracking-widest text-primary">STUDENT NOTES & ASSETS</h4>
                        </div>
                        <div className="bg-muted/20 p-8 rounded-[2rem] text-sm font-medium text-muted-foreground leading-relaxed italic border border-primary/5">
                          "{submission.textAnswer || 'No textual notes provided.'}"
                        </div>
                      </div>

                      {submission.files && submission.files.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {submission.files.map((file, i) => (
                            <div key={i} className="flex items-center justify-between p-5 bg-white border-2 border-primary/5 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
                              <div className="flex items-center gap-4 overflow-hidden">
                                <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary shrink-0"><FileText size={18} /></div>
                                <div className="overflow-hidden">
                                  <p className="font-black text-xs uppercase tracking-tight text-foreground truncate">{file.name}</p>
                                  <p className="text-[9px] font-bold text-muted-foreground mt-1 uppercase">Digital Evidence</p>
                                </div>
                              </div>
                              <Button variant="outline" size="icon" asChild className="h-10 w-10 rounded-full hover:bg-primary hover:text-white">
                                <a href={file.url} target="_blank" rel="noopener noreferrer"><Download size={16} /></a>
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* FINAL GRADING CONSOLE */}
                  <div className="pt-10 border-t-4 border-dashed border-primary/5">
                    <div className="bg-primary p-10 rounded-[2.5rem] text-white flex flex-col lg:flex-row items-end lg:items-center gap-10 shadow-2xl shadow-primary/20 relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                        <Edit3 size={160} />
                      </div>
                      
                      <div className="flex-none space-y-3 relative z-10 w-full lg:w-auto text-center lg:text-left">
                        <Label className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60">FINAL VALIDATED SCORE</Label>
                        <div className="flex items-center justify-center lg:justify-start gap-4">
                          <Input 
                            type="number" 
                            value={grades[subId] || ''} 
                            onChange={e => setGrades(g => ({...g, [subId]: e.target.value}))}
                            disabled={isGraded}
                            className="h-20 w-32 bg-white/10 border-none rounded-2xl text-center font-black text-4xl tracking-tighter focus:ring-white/20" 
                          />
                          <span className="text-4xl font-black opacity-20">/</span>
                          <span className="text-2xl font-black opacity-40">{classwork.totalPoints}</span>
                        </div>
                      </div>

                      <div className="flex-1 space-y-3 relative z-10 w-full">
                        <Label className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60">INSTRUCTOR FEEDBACK</Label>
                        <Input 
                          value={feedbacks[subId] || ''} 
                          onChange={e => setFeedbacks(f => ({...f, [subId]: e.target.value}))}
                          disabled={isGraded}
                          placeholder="Compose your critique or guidance..." 
                          className="h-20 bg-white/10 border-none rounded-2xl px-8 font-bold text-lg placeholder:text-white/20 focus:ring-white/20" 
                        />
                      </div>

                      <div className="flex-none relative z-10 w-full lg:w-auto">
                        {!isGraded ? (
                          <Button 
                            onClick={() => handleGradeSubmission(subId)}
                            className="h-20 w-full lg:w-auto px-12 bg-white text-primary hover:bg-white/90 font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-xl shadow-black/20 transition-all active:scale-95 gap-3"
                          >
                            <Send size={20} /> DEPLOY GRADE
                          </Button>
                        ) : (
                          <div className="h-20 flex items-center justify-center px-12 bg-green-500 rounded-2xl shadow-xl gap-3">
                            <CheckCircle2 size={24} />
                            <span className="font-black uppercase text-xs tracking-widest">GRADE ARCHIVED</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
