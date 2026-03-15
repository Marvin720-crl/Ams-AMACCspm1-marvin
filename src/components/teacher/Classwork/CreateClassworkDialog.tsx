
'use client';

import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addClassworkAction } from '@/app/actions/dbActions';
import { toast } from 'sonner';
import { Loader2, Calendar as CalendarIcon, Clock, Plus, Trash2, HelpCircle, ListTodo } from 'lucide-react';
import { QuizQuestion } from '@/utils/storage';

interface CreateClassworkDialogProps {
  subjectId: string;
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateClassworkDialog({ subjectId, onClose, onCreated }: CreateClassworkDialogProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDateDate, setDueDateDate] = useState('');
  const [dueDateTime, setDueDateTime] = useState('23:59');
  const [submissionType, setSubmissionType] = useState<'file' | 'quiz'>('file');
  const [type, setType] = useState<'quiz' | 'activity' | 'performance' | 'final_output'>('activity');
  const [totalPoints, setTotalPoints] = useState('100');
  
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const handleAddQuestion = () => {
    const newQuestion: QuizQuestion = {
      id: `Q-${Date.now()}`,
      text: '',
      type: 'mcq',
      options: ['', '', '', ''],
      correctAnswer: '',
      points: 5
    };
    setQuestions([...questions, newQuestion]);
  };

  const removeQuestion = (id: string) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const updateQuestion = (id: string, updates: Partial<QuizQuestion>) => {
    setQuestions(questions.map(q => q.id === id ? { ...q, ...updates } : q));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title || !dueDateDate || !dueDateTime) {
      toast.error("Please fill in Title, Date, and Time.");
      return;
    }

    if (submissionType === 'quiz' && questions.length === 0) {
      toast.error("Please add at least one question for the quiz.");
      return;
    }

    setLoading(true);

    try {
      const attachmentFiles = await Promise.all(
        files.map(file => {
          return new Promise<{name: string, data: string}>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve({ name: file.name, data: reader.result as string });
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
        })
      );
        
      const dueDate = `${dueDateDate}T${dueDateTime}`;
      
      const calculatedTotalPoints = submissionType === 'quiz' 
        ? questions.reduce((sum, q) => sum + Number(q.points), 0)
        : Number(totalPoints);

      await addClassworkAction({
        subjectId,
        teacherId: user.id,
        title,
        description,
        dueDate,
        type,
        submissionType,
        questions: submissionType === 'quiz' ? questions : undefined,
        totalPoints: calculatedTotalPoints,
        status: 'published',
        attachmentFiles,
      });

      toast.success("Assessment published successfully!");
      onCreated();
    } catch (err) {
      console.error(err);
      toast.error("Failed to publish assessment.");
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
              <Plus className="h-8 w-8" /> CREATE ASSESSMENT
            </DialogTitle>
            <DialogDescription className="text-white/70 font-bold uppercase text-[10px] tracking-widest mt-2">
              SETUP NATIVE QUIZZES OR FILE-BASED ASSIGNMENTS
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-10 space-y-10 bg-white">
          {/* General Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">ASSESSMENT TITLE *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} required className="h-14 rounded-2xl border-primary/10 font-bold px-6 bg-muted/10" placeholder="e.g. Midterm Quiz #1" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">CATEGORY *</Label>
              <Select value={type} onValueChange={(v: any) => setType(v)}>
                <SelectTrigger className="h-14 rounded-2xl border-primary/10 font-bold px-6 bg-muted/10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  <SelectItem value="activity" className="font-bold">ACTIVITY</SelectItem>
                  <SelectItem value="quiz" className="font-bold">QUIZ</SelectItem>
                  <SelectItem value="performance" className="font-bold">PERFORMANCE</SelectItem>
                  <SelectItem value="final_output" className="font-bold">FINAL OUTPUT</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">INSTRUCTIONS (OPTIONAL)</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="rounded-2xl p-6 border-primary/10 min-h-[100px] bg-white" placeholder="Provide guidelines for the students..." />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">DUE DATE</Label>
              <Input type="date" value={dueDateDate} onChange={e => setDueDateDate(e.target.value)} required className="h-12 rounded-xl border-primary/10 font-bold" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">DUE TIME</Label>
              <Input type="time" value={dueDateTime} onChange={e => setDueDateTime(e.target.value)} required className="h-12 rounded-xl border-primary/10 font-bold" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">SUBMISSION MODE</Label>
              <Select value={submissionType} onValueChange={(v: any) => setSubmissionType(v)}>
                <SelectTrigger className="h-12 rounded-xl border-primary/10 font-bold bg-muted/10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="file" className="font-bold">FILE UPLOAD / PIC</SelectItem>
                  <SelectItem value="quiz" className="font-bold">NATIVE QUIZ (IN-APP)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {submissionType === 'file' ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">MAXIMUM POINTS</Label>
                <Input type="number" value={totalPoints} onChange={e => setTotalPoints(e.target.value)} required className="h-14 rounded-2xl border-primary/10 font-bold px-6 bg-muted/10 w-full md:w-48" />
              </div>
              <div className="p-10 border-4 border-dashed rounded-[2.5rem] border-primary/5 bg-primary/[0.02] text-center">
                <Label className="font-black uppercase text-xs tracking-widest text-primary mb-4 block">ATTACH REFERENCE FILES (OPTIONAL)</Label>
                <Input type="file" multiple onChange={handleFileChange} className="h-auto py-2 bg-white rounded-xl shadow-sm" />
              </div>
            </div>
          ) : (
            <div className="space-y-10">
              <div className="flex items-center justify-between border-b border-primary/5 pb-4">
                <div>
                  <h3 className="text-xl font-black uppercase tracking-tighter text-primary">QUIZ ARCHITECTURE</h3>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">BUILD YOUR QUESTIONS BELOW</p>
                </div>
                <div className="bg-primary/5 px-6 py-3 rounded-2xl">
                  <p className="text-[10px] font-black text-primary uppercase tracking-widest">TOTAL POINTS</p>
                  <p className="text-2xl font-black text-primary leading-none mt-1">
                    {questions.reduce((sum, q) => sum + Number(q.points), 0)}
                  </p>
                </div>
              </div>

              <div className="space-y-8">
                {questions.map((q, idx) => (
                  <div key={q.id} className="p-8 bg-muted/10 rounded-[2.5rem] border-2 border-primary/5 relative group animate-in slide-in-from-bottom-4 duration-300">
                    <button type="button" onClick={() => removeQuestion(q.id)} className="absolute top-6 right-6 h-10 w-10 rounded-full bg-white text-red-500 shadow-lg border border-red-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Trash2 size={18} />
                    </button>

                    <div className="flex flex-col md:flex-row gap-6 mb-6">
                      <div className="flex-1 space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">QUESTION #{idx + 1}</Label>
                        <Input value={q.text} onChange={e => updateQuestion(q.id, { text: e.target.value })} className="h-14 rounded-2xl bg-white border-primary/5 font-bold" placeholder="Type your question here..." />
                      </div>
                      <div className="w-full md:w-48 space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">TYPE</Label>
                        <Select value={q.type} onValueChange={(v: any) => updateQuestion(q.id, { type: v })}>
                          <SelectTrigger className="h-14 rounded-2xl bg-white border-primary/5 font-bold"><SelectValue /></SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="mcq" className="font-bold">MULTIPLE CHOICE</SelectItem>
                            <SelectItem value="explanation" className="font-bold">EXPLANATION</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="w-full md:w-32 space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">POINTS</Label>
                        <Input type="number" value={q.points} onChange={e => updateQuestion(q.id, { points: Number(e.target.value) })} className="h-14 rounded-2xl bg-white border-primary/5 font-bold text-center" />
                      </div>
                    </div>

                    {q.type === 'mcq' && (
                      <div className="space-y-6 bg-white p-8 rounded-3xl border border-primary/5 shadow-inner">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary/40 block mb-4">OPTIONS & KEY</Label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {q.options?.map((opt, optIdx) => (
                            <div key={optIdx} className="flex gap-2">
                              <Input 
                                value={opt} 
                                onChange={e => {
                                  const newOpts = [...(q.options || [])];
                                  newOpts[optIdx] = e.target.value;
                                  updateQuestion(q.id, { options: newOpts });
                                }} 
                                className={`h-12 rounded-xl border-none bg-muted/20 px-4 font-bold ${q.correctAnswer === opt && opt !== '' ? 'ring-2 ring-green-500' : ''}`} 
                                placeholder={`Option ${String.fromCharCode(65 + optIdx)}`} 
                              />
                              <Button 
                                type="button" 
                                variant={q.correctAnswer === opt && opt !== '' ? 'default' : 'outline'}
                                onClick={() => updateQuestion(q.id, { correctAnswer: opt })}
                                className="h-12 w-12 rounded-xl shrink-0"
                              >
                                {String.fromCharCode(65 + optIdx)}
                              </Button>
                            </div>
                          ))}
                        </div>
                        {q.correctAnswer && (
                          <p className="text-[9px] font-black text-green-600 uppercase tracking-widest mt-2 flex items-center gap-2">
                            <CheckCircle2 size={12} /> SYSTEM KEY: {q.correctAnswer}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                <Button type="button" onClick={handleAddQuestion} variant="outline" className="w-full h-20 rounded-[2.5rem] border-4 border-dashed border-primary/10 hover:bg-primary/5 hover:border-primary/30 transition-all font-black uppercase text-xs tracking-widest gap-3">
                  <Plus className="h-6 w-6" /> ADD QUESTION COMPONENT
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="p-10 bg-muted/10 border-t border-primary/5 flex-none flex flex-col sm:flex-row gap-4">
          <DialogClose asChild>
            <Button type="button" variant="ghost" className="flex-1 h-16 rounded-2xl font-black uppercase text-xs tracking-widest">CANCEL</Button>
          </DialogClose>
          <Button onClick={handleSubmit} disabled={loading} className="flex-[2] h-16 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-[0.3em] shadow-2xl shadow-primary/20 gap-4 transition-all active:scale-95">
            {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <Plus className="h-6 w-6" />}
            DEPLOY ASSESSMENT
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CheckCircle2({ size, className }: { size?: number, className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size || 24} 
      height={size || 24} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="3" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>
    </svg>
  );
}
