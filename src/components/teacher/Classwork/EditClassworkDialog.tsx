
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { updateClassworkAction, deleteClassworkAction, getEnrollmentsAction, getUsersAction } from '@/app/actions/dbActions';
import { toast } from 'sonner';
import { Loader2, Save, Calendar, Clock, Plus, Trash2, Upload, CheckCircle2, UserCheck } from 'lucide-react';
import { Classwork, QuizQuestion, User } from '@/utils/storage';
import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';

interface EditClassworkDialogProps {
  classwork: Classwork;
  onClose: () => void;
  onUpdated: () => void;
}

export default function EditClassworkDialog({ classwork, onClose, onUpdated }: EditClassworkDialogProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState(classwork.title);
  const [description, setDescription] = useState(classwork.description || '');
  
  const [datePart, timePart] = classwork.dueDate.split('T');
  const [dueDateDate, setDueDateDate] = useState(datePart || '');
  const [dueDateTime, setDueDateTime] = useState(timePart || '23:59');
  
  const [totalPoints, setTotalPoints] = useState(classwork.totalPoints?.toString() || '100');
  const [type, setType] = useState<'quiz' | 'activity' | 'performance' | 'final_output'>(classwork.type);
  const [submissionType, setSubmissionType] = useState<'file' | 'quiz'>(classwork.submissionType);
  const [questions, setQuestions] = useState<QuizQuestion[]>(classwork.questions || []);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const [enrolledStudents, setEnrolledStudents] = useState<User[]>([]);
  const [exemptedIds, setExemptedIds] = useState<string[]>(classwork.exemptedStudentIds || []);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const [enrollments, users] = await Promise.all([
          getEnrollmentsAction(),
          getUsersAction()
        ]);
        const enrolled = enrollments
          .filter(e => e.subjectId === classwork.subjectId && e.status === 'approved')
          .map(e => users.find(u => u.id === e.studentId))
          .filter((u): u is User => !!u);
        setEnrolledStudents(enrolled);
      } catch (e) {
        console.error(e);
      }
    };
    loadStudents();
  }, [classwork.subjectId]);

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
    setQuestions(questions.map(q => {
      if (q.id === id) {
        const updated = { ...q, ...updates };
        if (updates.type === 'tf') {
          updated.options = ['True', 'False'];
        }
        return updated;
      }
      return q;
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const toggleExempted = (id: string) => {
    setExemptedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title || !dueDateDate || !dueDateTime) {
      toast.error("Pakilagay ang Title at Deadline.");
      return;
    }

    setLoading(true);

    try {
      const dueDate = `${dueDateDate}T${dueDateTime}`;
      
      const calculatedTotalPoints = submissionType === 'quiz' 
        ? questions.reduce((sum, q) => sum + Number(q.points), 0)
        : Number(totalPoints);

      await updateClassworkAction(classwork.id, {
        title,
        description,
        dueDate,
        totalPoints: calculatedTotalPoints,
        type,
        submissionType,
        questions: submissionType === 'quiz' ? questions : undefined,
        exemptedStudentIds: exemptedIds,
      });

      toast.success("Assessment updated successfully!");
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update assessment.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Sigurado ka bang nais mong burahin ang activity na ito? Lahat ng submissions ng estudyante ay permanenteng mawawala.")) return;
    
    setLoading(true);
    try {
      await deleteClassworkAction(classwork.id);
      toast.success("Activity at lahat ng submissions nito ay tuluyan nang binura.");
      onUpdated();
    } catch (err) {
      toast.error("Hindi matanggal ang assessment sa system.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl rounded-[2.5rem] p-0 overflow-hidden border-none shadow-3xl flex flex-col h-[90vh]">
        
        {/* HEADER AREA */}
        <div className="p-10 pb-6 bg-white relative flex-none">
          {/* DELETE BUTTON */}
          <div className="absolute top-10 right-10 flex gap-2">
             <button 
                type="button" 
                onClick={handleDelete}
                disabled={loading}
                className="h-12 w-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-600 hover:text-white transition-all active:scale-95 shadow-sm"
                title="Delete Assessment"
             >
                <Trash2 size={20} />
             </button>
          </div>

          <DialogHeader className="space-y-1">
            <DialogTitle className="text-3xl font-black text-[#D1432A] uppercase tracking-tight">MODIFY CLASSWORK</DialogTitle>
            <DialogDescription className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              UPDATE PARAMETERS AND DEADLINES FOR THIS ASSESSMENT.
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* SCROLLABLE FORM BODY */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-10 pt-0 space-y-8 bg-white">
          
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">TITLE</Label>
            <Input 
              value={title} 
              onChange={e => setTitle(e.target.value)} 
              required 
              className="h-14 rounded-xl border border-slate-100 bg-white px-6 font-bold text-slate-700 focus:ring-primary/10 transition-all placeholder:text-muted-foreground/30" 
              placeholder="Assessment Title" 
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">DESCRIPTION (OPTIONAL)</Label>
            <Textarea 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
              className="rounded-xl p-6 border border-slate-100 bg-white min-h-[140px] font-medium text-slate-600 focus:ring-primary/10 transition-all" 
              placeholder="Provide instructions for your students..." 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">DUE DATE</Label>
              <div className="relative group">
                <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 text-[#D1432A] h-5 w-5" />
                <Input 
                  type="date" 
                  value={dueDateDate} 
                  onChange={e => setDueDateDate(e.target.value)} 
                  required 
                  className="h-14 pl-14 rounded-xl border border-slate-100 bg-white font-bold text-slate-700" 
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">DUE TIME</Label>
              <div className="relative group">
                <Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-[#D1432A] h-5 w-5" />
                <Input 
                  type="time" 
                  value={dueDateTime} 
                  onChange={e => setDueDateTime(e.target.value)} 
                  required 
                  className="h-14 pl-14 rounded-xl border border-slate-100 bg-white font-bold text-slate-700" 
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase text-slate-800 ml-1">TOTAL POINTS</Label>
              <Input 
                type="number" 
                value={totalPoints} 
                onChange={e => setTotalPoints(e.target.value)} 
                required 
                className="h-14 rounded-xl border border-slate-100 bg-white px-6 font-black text-xl text-slate-800" 
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase text-slate-800 ml-1">CATEGORY</Label>
              <Select value={type} onValueChange={(v: any) => {
                setType(v);
                if (v === 'quiz') setSubmissionType('quiz');
                else setSubmissionType('file');
              }}>
                <SelectTrigger className="h-14 rounded-xl border border-slate-100 bg-white px-6 font-bold text-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="activity" className="font-bold">Activity</SelectItem>
                  <SelectItem value="quiz" className="font-bold">Quiz</SelectItem>
                  <SelectItem value="performance" className="font-bold">Performance</SelectItem>
                  <SelectItem value="final_output" className="font-bold">Final Output</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* EXEMPTED STUDENTS SECTION */}
          <div className="p-8 bg-blue-50/50 border-2 border-blue-100 rounded-3xl space-y-6">
            <div className="flex items-center gap-3">
              <UserCheck className="h-5 w-5 text-blue-600" />
              <Label className="text-[10px] font-black uppercase tracking-widest text-blue-600">EXEMPTED STUDENTS (10/10 Logic)</Label>
            </div>
            <p className="text-[10px] font-bold text-blue-800/60 uppercase tracking-widest leading-relaxed">
              Ang mga estudyanteng mapipili dito ay hindi na kailangang mag-submit. Sila ay awtomatikong makakakuha ng PERFECT SCORE para sa task na ito.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {enrolledStudents.map(student => (
                <div key={student.id} className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-blue-50 shadow-sm">
                  <Checkbox 
                    id={`exempt-edit-${student.id}`} 
                    checked={exemptedIds.includes(student.id)}
                    onCheckedChange={() => toggleExempted(student.id)}
                  />
                  <label htmlFor={`exempt-edit-${student.id}`} className="text-[10px] font-black uppercase text-slate-700 truncate cursor-pointer">
                    {student.name}
                  </label>
                </div>
              ))}
              {enrolledStudents.length === 0 && (
                <p className="text-[10px] font-bold text-slate-400 italic">No enrolled students found.</p>
              )}
            </div>
          </div>

          <div className="p-8 border-2 border-dashed rounded-3xl border-rose-50 bg-[#FFF9F9] space-y-4">
            <Label className="text-[10px] font-black uppercase tracking-widest text-[#D1432A] ml-1">INSTRUCTIONAL MATERIALS (ATTACHMENTS)</Label>
            <div className="bg-white border border-slate-100 rounded-xl p-4 flex items-center justify-between group hover:border-primary/20 transition-all">
              <input 
                type="file" 
                multiple 
                onChange={handleFileChange}
                className="text-xs font-bold text-slate-500 file:hidden cursor-pointer w-full"
              />
              <Upload className="h-4 w-4 text-slate-300" />
            </div>
            
            {classwork.attachments && classwork.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {classwork.attachments.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white border border-green-100 rounded-lg text-[10px] font-bold text-green-600">
                    <span className="truncate max-w-[150px]">{f.name}</span>
                    <CheckCircle2 size={12} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {submissionType === 'quiz' && (
            <div className="space-y-8 pt-8 border-t border-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black uppercase tracking-tight text-slate-800">QUIZ ARCHITECTURE</h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">DEFINE QUESTIONS AND AUTO-CHECKING LOGIC</p>
                </div>
                <Button type="button" onClick={handleAddQuestion} variant="outline" className="h-10 rounded-full font-black uppercase text-[9px] tracking-widest border-primary/10">
                  <Plus className="h-3 w-3 mr-1" /> Add Question
                </Button>
              </div>

              <div className="space-y-6">
                {questions.map((q, idx) => (
                  <div key={q.id} className="p-6 bg-slate-50/50 border border-slate-100 rounded-2xl relative group">
                    <button type="button" onClick={() => removeQuestion(q.id)} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 transition-colors">
                      <Trash2 size={16} />
                    </button>
                    
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                      <div className="md:col-span-2 space-y-1">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-slate-400">QUESTION #{idx + 1}</Label>
                        <Input value={q.text} onChange={e => updateQuestion(q.id, { text: e.target.value })} className="h-10 rounded-lg border-none bg-white font-bold" placeholder="Question Text" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-slate-400">TYPE</Label>
                        <Select value={q.type} onValueChange={(v: any) => updateQuestion(q.id, { type: v })}>
                          <SelectTrigger className="h-10 rounded-lg border-none bg-white font-bold"><SelectValue /></SelectTrigger>
                          <SelectContent className="rounded-lg">
                            <SelectItem value="mcq" className="font-bold">MCQ</SelectItem>
                            <SelectItem value="tf" className="font-bold">True or False</SelectItem>
                            <SelectItem value="identification" className="font-bold">Identification</SelectItem>
                            <SelectItem value="enumeration" className="font-bold">Enumeration</SelectItem>
                            <SelectItem value="explanation" className="font-bold">Explanation</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-slate-400">POINTS</Label>
                        <Input type="number" value={q.points} onChange={e => updateQuestion(q.id, { points: Number(e.target.value) })} className="h-10 rounded-lg border-none bg-white font-bold text-center" />
                      </div>
                    </div>

                    {q.type === 'mcq' && (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        {q.options?.map((opt, optIdx) => (
                          <div key={optIdx} className="flex gap-2">
                            <Input 
                              value={opt} 
                              onChange={e => {
                                const newOpts = [...(q.options || [])];
                                newOpts[optIdx] = e.target.value;
                                updateQuestion(q.id, { options: newOpts });
                              }} 
                              className={cn("h-9 rounded-lg border-none bg-white text-xs font-bold", q.correctAnswer === opt && opt !== '' && "ring-2 ring-green-500")} 
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}`} 
                            />
                            <button 
                              type="button" 
                              onClick={() => updateQuestion(q.id, { correctAnswer: opt })}
                              className={cn("h-9 w-9 rounded-lg flex items-center justify-center font-black text-[10px] transition-all", q.correctAnswer === opt && opt !== '' ? "bg-green-500 text-white shadow-lg" : "bg-white text-slate-300 border border-slate-100")}
                            >
                              {String.fromCharCode(65 + optIdx)}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'tf' && (
                      <div className="flex gap-4 pt-2">
                        {['True', 'False'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => updateQuestion(q.id, { correctAnswer: opt })}
                            className={cn(
                              "h-10 px-6 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all",
                              q.correctAnswer === opt ? "bg-green-500 text-white shadow-lg" : "bg-white text-slate-400 border border-slate-100"
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    {(q.type === 'identification' || q.type === 'enumeration') && (
                      <div className="pt-2 space-y-2">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-green-600">CORRECT ANSWER / KEYS</Label>
                        <Input 
                          value={q.correctAnswer || ''} 
                          onChange={e => updateQuestion(q.id, { correctAnswer: e.target.value })} 
                          className="h-10 rounded-lg border-2 border-green-100 bg-white font-bold" 
                          placeholder={q.type === 'identification' ? "Expected Answer" : "Key items separated by commas"} 
                        />
                        {q.type === 'enumeration' && <p className="text-[8px] font-bold text-slate-400 uppercase">Note: Para sa enumeration, paghiwalayin ang mga tamang sagot gamit ang comma (,).</p>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FOOTER AREA */}
        <div className="p-8 bg-slate-50/50 border-t border-slate-100 flex-none flex items-center justify-between px-12">
          <button 
            type="button" 
            onClick={onClose} 
            className="font-black uppercase text-xs tracking-[0.2em] text-slate-400 hover:text-primary transition-colors"
          >
            CANCEL
          </button>
          
          <Button 
            onClick={handleSubmit} 
            disabled={loading} 
            className="h-16 px-12 rounded-2xl bg-[#D1432A] hover:bg-[#B33620] text-white font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-red-900/10 gap-4 transition-all active:scale-95 disabled:grayscale"
          >
            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : <Save className="h-5 w-5" />}
            SAVE MODIFICATIONS
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
