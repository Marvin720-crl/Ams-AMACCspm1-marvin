
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Classwork, QuizAnswer } from '@/utils/storage';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { addSubmissionAction } from '@/app/actions/dbActions';
import { toast } from 'sonner';
import { Loader2, Upload, Send, CheckCircle2, ListTodo } from 'lucide-react';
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
        toast.error("Please provide an answer or upload a pic of your score.");
        return;
      }
    } else {
      const answeredCount = Object.keys(quizAnswers).length;
      if (answeredCount < (classwork.questions?.length || 0)) {
        toast.error("Please answer all questions before submitting.");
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

      // Construct formatted quiz answers
      const formattedQuizAnswers: QuizAnswer[] = classwork.questions?.map(q => ({
        questionId: q.id,
        value: quizAnswers[q.id] || '',
        // Auto-check logic if it's MCQ
        earnedPoints: q.type === 'mcq' && q.correctAnswer === quizAnswers[q.id] ? q.points : 0
      })) || [];

      await addSubmissionAction({
        classworkId: classwork.id,
        studentId: user.id,
        textAnswer: textAnswer,
        submissionFiles: submissionFiles,
        quizAnswers: formattedQuizAnswers,
        status: 'submitted',
      });
      
      toast.success("Work transmitted! Awaiting teacher review.");
      onSubmitted();

    } catch (err) {
      console.error(err);
      toast.error("Transmission failure. Check connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl rounded-[3rem] p-0 overflow-hidden border-none shadow-3xl flex flex-col h-[90vh]">
        <div className="bg-primary p-10 text-white flex-none">
          <DialogHeader>
            <DialogTitle className="text-3xl font-black uppercase tracking-tighter flex items-center gap-4">
              {classwork.submissionType === 'file' ? <Upload className="h-8 w-8" /> : <ListTodo className="h-8 w-8" />}
              SUBMIT ASSESSMENT
            </DialogTitle>
            <DialogDescription className="text-white/70 font-bold uppercase text-[10px] tracking-widest mt-2">
              {classwork.title} • {classwork.type.toUpperCase()}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-10 space-y-10 bg-white">
          {classwork.submissionType === 'file' ? (
            <div className="space-y-10">
              <div className="p-10 border-4 border-dashed rounded-[2.5rem] border-primary/5 bg-primary/[0.02] text-center">
                <div className="h-16 w-16 rounded-2xl bg-white shadow-xl mx-auto flex items-center justify-center text-primary mb-4 border border-primary/5">
                  <Upload />
                </div>
                <Label className="font-black uppercase text-sm tracking-tight text-foreground block mb-2">UPLOAD SCORE PIC / ASSETS *</Label>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-8">PDF, PPT, DOCX, OR SCORE SCREENSHOTS</p>
                <Input type="file" multiple onChange={handleFileChange} className="h-auto py-2 bg-white rounded-xl shadow-sm" />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">NOTES / ADDITIONAL INFO</Label>
                <Textarea value={textAnswer} onChange={e => setTextAnswer(e.target.value)} className="rounded-2xl p-6 border-primary/10 min-h-[140px] font-medium" placeholder="Type any notes for your teacher here..." />
              </div>
            </div>
          ) : (
            <div className="space-y-12">
              <div className="bg-primary/5 p-8 rounded-[2.5rem] border-2 border-primary/10">
                <p className="text-[10px] font-black uppercase text-primary tracking-[0.2em] mb-2">Instructions</p>
                <p className="text-sm font-bold text-primary/80 leading-relaxed italic">
                  "{classwork.description || 'Answer all questions carefully. Your score will be verified by the teacher before finalizing.'}"
                </p>
              </div>

              <div className="space-y-10">
                {classwork.questions?.map((q, idx) => (
                  <div key={q.id} className="p-8 bg-muted/10 rounded-[2.5rem] border-2 border-primary/5 animate-in slide-in-from-bottom-4 duration-300">
                    <div className="flex justify-between items-start mb-6">
                      <p className="text-[10px] font-black uppercase text-primary tracking-widest">Question #{idx + 1}</p>
                      <Badge variant="outline" className="font-black text-[9px] uppercase tracking-widest border-primary/10">{q.points} PTS</Badge>
                    </div>
                    
                    <h3 className="text-xl font-black uppercase tracking-tight text-foreground mb-8">{q.text}</h3>

                    {q.type === 'mcq' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {q.options?.map((opt, optIdx) => (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleQuizAnswer(q.id, opt)}
                            className={cn(
                              "p-5 rounded-2xl border-2 text-left font-black uppercase text-xs tracking-widest transition-all active:scale-95",
                              quizAnswers[q.id] === opt 
                                ? "bg-primary text-white border-primary shadow-xl shadow-primary/20" 
                                : "bg-white border-primary/5 text-muted-foreground hover:border-primary/20"
                            )}
                          >
                            <span className="opacity-40 mr-3">{String.fromCharCode(65 + optIdx)}.</span>
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/40 ml-1">YOUR EXPLANATION</Label>
                        <Textarea 
                          value={quizAnswers[q.id] || ''} 
                          onChange={e => handleQuizAnswer(q.id, e.target.value)}
                          className="rounded-2xl p-6 bg-white border-primary/5 font-medium min-h-[120px]"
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

        <div className="p-10 bg-muted/10 border-t border-primary/5 flex-none flex flex-col sm:flex-row gap-4">
          <DialogClose asChild>
            <Button type="button" variant="ghost" className="flex-1 h-16 rounded-2xl font-black uppercase text-xs tracking-widest">CANCEL</Button>
          </DialogClose>
          <Button onClick={handleSubmit} disabled={loading} className="flex-[2] h-16 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-[0.3em] shadow-2xl shadow-primary/20 gap-4 transition-all active:scale-95">
            {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <Send className="h-6 w-6" />}
            COMMIT SUBMISSION
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
