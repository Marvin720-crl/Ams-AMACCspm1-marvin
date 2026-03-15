'use client';

import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { updateClassworkAction } from '@/app/actions/dbActions';
import { toast } from 'sonner';
import { Loader2, Save, Calendar, Clock, Edit3, X } from 'lucide-react';
import { Classwork } from '@/utils/storage';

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
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title || !dueDateDate || !dueDateTime || !totalPoints) {
      toast.error("Please fill in Title, Date, Time, and Points.");
      return;
    }
    setLoading(true);

    try {
      const dueDate = `${dueDateDate}T${dueDateTime}`;
      
      await updateClassworkAction(classwork.id, {
        title,
        description,
        dueDate,
        totalPoints: parseInt(totalPoints),
        type,
      });

      toast.success("Assignment updated successfully!");
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update assignment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl rounded-[2.5rem] p-0 overflow-hidden border-none shadow-3xl flex flex-col h-[90vh]">
        
        {/* HEADER AREA */}
        <div className="p-10 pb-6 bg-white relative flex-none">
          <DialogClose className="absolute right-8 top-8 rounded-full p-2 hover:bg-muted transition-colors">
            <X className="h-5 w-5 text-muted-foreground" />
          </DialogClose>
          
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
              className="h-14 rounded-xl border border-slate-100 bg-white px-6 font-bold text-slate-700 focus:ring-primary/10 transition-all" 
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">DESCRIPTION (OPTIONAL)</Label>
            <Textarea 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
              className="rounded-xl p-6 border border-slate-100 bg-white min-h-[140px] font-medium text-slate-600 focus:ring-primary/10 transition-all" 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">DUE DATE</Label>
              <div className="relative">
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
              <div className="relative">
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
              <Select value={type} onValueChange={(v: any) => setType(v)}>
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
            className="h-16 px-12 rounded-2xl bg-primary hover:bg-primary/90 text-white font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-primary/20 gap-4 transition-all active:scale-95 disabled:grayscale"
          >
            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : <Save className="h-5 w-5" />}
            SAVE MODIFICATIONS
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
