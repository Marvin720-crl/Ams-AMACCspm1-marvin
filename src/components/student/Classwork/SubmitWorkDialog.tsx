
'use client';

import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Classwork, QuizAnswer } from '@/utils/storage';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { addSubmissionAction } from '@/app/actions/dbActions';
import { toast } from 'sonner';
import { Loader2, Upload, Send, ListTodo, ClipboardList } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SubmitWorkDialogProps {
  classwork: Classwork;
  onClose: () => void;
  onSubmitted: () => void;
}

export default function SubmitWorkDialog({ classwork, onClose, onSubmitted }: SubmitWorkDialogProps) {
  const { user } = useAuth();
  const [textAnswer, setTextAnswer] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleQuizAnswer = (qId: string, value: string) => {
    setQuizAnswers(prev => ({ ...prev, [qId]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (classwork.submissionType === 'file') {
      if (files.length === 0 && !textAnswer.trim()) {
        toast.error("Please upload your work or provide notes.");
        return;
      }
    } else {
      const questionsCount = classwork.questions?.length || 0;
      if (Object.keys(quizAnswers).length < questionsCount) {
        toast.error("Sagutan ang lahat ng tanong bago mag-submit.");
        return;
      }
    }

    setLoading(true);

    try {
      const submissionFiles = await Promise.all(
        files.map(file => {
          return new Promise<{ name: string, data: string }>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve({ name: file.name, data: reader.result as string });
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
        })
      );

      const formattedQuizAnswers: QuizAnswer[] = classwork.questions?.map(q => {
        const studentValue = quizAnswers[q.id] || '';
        let earnedPoints = 0;

        if (q.type === 'mcq' || q.type === 'tf') {
          if (q.correctAnswer === studentValue) earnedPoints = q.points;
        } else if (q.type === 'identification') {
          if (q.correctAnswer?.toLowerCase().trim() === studentValue.toLowerCase().trim()) earnedPoints = q.points;
        } else if (q.type === 'enumeration') {
          // Manual grading recommended, but we can give hints
          earnedPoints = 0; 
        }

        return {
          questionId: q.id,
          value: studentValue,
          earnedPoints
        };
      }) || [];

      await addSubmissionAction({
        classworkId: classwork.id,
        studentId: user.id,
        textAnswer: textAnswer,
        submissionFiles: submissionFiles,
        quizAnswers: formattedQuizAnswers,
        status: 'submitted',
      } as any);
      
      toast.success("Work submitted! Awaiting teacher review.");
      onSubmitted();

    } catch (err) {
      console.error(err);
      toast.error("Submission failure.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl rounded-[3rem] p-0 overflow-hidden border-none shadow-3xl flex flex-col h-[90vh]">
        
        {/* HEADER - Matches Screenshot */}
        <div className="bg-primary p-12 text-white flex-none">
          <DialogHeader>
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 flex items-center justify-center">
                <ListTodo size={40} className="text-white" />
              </div>
              <DialogTitle className="text-4xl font-black uppercase tracking-tighter">
                SUBMIT ASSESSMENT
              </DialogTitle>
            </div>
            <DialogDescription className="text-white/70 font-bold uppercase text-[11px] tracking-widest mt-3 ml-1">
              {classwork.title} • {classwork.type.toUpperCase()}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* CONTENT AREA */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-12 space-y-12 bg-white">
          
          {/* INSTRUCTIONS BOX - Matches Screenshot */}
          <div className="bg-primary/[0.03] p-10 rounded-[3rem] border-2 border-primary/5">
            <p className="text-[11px] font-black uppercase text-primary tracking-[0.2em] mb-3">Instructions</p>
            <p className="text-lg font-bold text-primary/80 leading-relaxed italic">
              "{classwork.description || 'Please complete the requirements for this activity.'}"
            </p>
          </div>

          {classwork.submissionType === 'file' ? (
            <div className="space-y-10">
              <div className="p-12 border-4 border-dashed rounded-[3rem] border-primary/5 bg-primary/[0.01] text-center">
                <div className="h-16 w-16 rounded-2xl bg-white shadow-xl mx-auto flex items-center justify-center text-primary mb-6 border border-primary/5">
                  <Upload />
                </div>
                <Label className="font-black uppercase text-sm tracking-tight text-foreground block mb-2">UPLOAD ASSETS *</Label>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-8">PDF, PPT, DOCX, OR IMAGES</p>
                <div className="max-w-sm mx-auto">
                  <Input type="file" multiple onChange={handleFileChange} className="h-auto py-3 bg-white rounded-2xl shadow-sm border-primary/10" />
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-2">NOTES / ADDITIONAL INFO</Label>
                <Textarea value={textAnswer} onChange={e => setTextAnswer(e.target.value)} className="rounded-[2rem] p-8 border-primary/5 bg-muted/10 min-h-[160px] font-medium" placeholder="Type any notes for your teacher here..." />
              </div>
            </div>
          ) : (
            <div className="space-y-12">
              <div className="space-y-10">
                {classwork.questions?.map((q, idx) => (
                  <div key={q.id} className="p-10 bg-muted/10 rounded-[3rem] border-2 border-primary/5 animate-in slide-in-from-bottom-4 duration-300">
                    <div className="flex justify-between items-start mb-8">
                      <p className="text-[11px] font-black uppercase text-primary tracking-widest">Question #{idx + 1}</p>
                      <span className="font-black text-[10px] uppercase tracking-widest bg-primary/5 px-4 py-1.5 rounded-full border border-primary/10">{q.points} PTS</span>
                    </div>
                    
                    <h3 className="text-2xl font-black uppercase tracking-tight text-foreground mb-10 leading-tight">{q.text}</h3>

                    {q.type === 'mcq' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {q.options?.map((opt, optIdx) => (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleQuizAnswer(q.id, opt)}
                            className={cn(
                              "p-6 rounded-2xl border-2 text-left font-black uppercase text-xs tracking-widest transition-all active:scale-95",
                              quizAnswers[q.id] === opt 
                                ? "bg-primary text-white border-primary shadow-xl" 
                                : "bg-white border-primary/5 text-muted-foreground hover:border-primary/20"
                            )}
                          >
                            <span className="opacity-40 mr-4">{String.fromCharCode(65 + optIdx)}.</span>
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    {q.type === 'tf' && (
                      <div className="flex gap-4">
                        {['True', 'False'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleQuizAnswer(q.id, opt)}
                            className={cn(
                              "flex-1 h-16 rounded-2xl border-2 font-black uppercase text-xs tracking-widest transition-all active:scale-95",
                              quizAnswers[q.id] === opt
                                ? "bg-primary text-white border-primary shadow-xl"
                                : "bg-white border-primary/5 text-muted-foreground hover:border-primary/20"
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    {q.type === 'identification' && (
                      <div className="space-y-3">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/40 ml-2">YOUR ANSWER (IDENTIFICATION)</Label>
                        <Input 
                          value={quizAnswers[q.id] || ''} 
                          onChange={e => handleQuizAnswer(q.id, e.target.value)}
                          className="h-14 rounded-xl border-primary/5 bg-white font-bold px-6"
                          placeholder="Type your answer here..."
                        />
                      </div>
                    )}

                    {q.type === 'enumeration' && (
                      <div className="space-y-3">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/40 ml-2">LIST YOUR ANSWERS (ENUMERATION)</Label>
                        <Textarea 
                          value={quizAnswers[q.id] || ''} 
                          onChange={e => handleQuizAnswer(q.id, e.target.value)}
                          className="rounded-[2rem] p-8 bg-white border-primary/5 font-medium min-h-[120px]"
                          placeholder="List items separated by commas..."
                        />
                      </div>
                    )}

                    {q.type === 'explanation' && (
                      <div className="space-y-3">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/40 ml-2">YOUR EXPLANATION</Label>
                        <Textarea 
                          value={quizAnswers[q.id] || ''} 
                          onChange={e => handleQuizAnswer(q.id, e.target.value)}
                          className="rounded-[2rem] p-8 bg-white border-primary/5 font-medium min-h-[160px]"
                          placeholder="Compose your answer here..."
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FOOTER - Matches Screenshot */}
        <div className="p-10 bg-muted/10 border-t border-primary/5 flex-none flex items-center justify-between px-16">
          <DialogClose asChild>
            <button className="font-black uppercase text-xs tracking-[0.2em] text-foreground hover:text-primary transition-colors">
              CANCEL
            </button>
          </DialogClose>
          
          <Button 
            onClick={handleSubmit} 
            disabled={loading} 
            className="h-20 px-16 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-[0.2em] shadow-2xl shadow-primary/20 gap-4 transition-all active:scale-95 disabled:grayscale"
          >
            {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <Send className="h-6 w-6" />}
            SUBMIT ANSWERS
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
