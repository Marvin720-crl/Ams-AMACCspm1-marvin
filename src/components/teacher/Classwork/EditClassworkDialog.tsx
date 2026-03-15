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
import { Loader2, Save, Calendar as CalendarIcon, Clock, Edit3 } from 'lucide-react';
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
      <DialogContent className="sm:max-w-4xl rounded-[3rem] p-0 overflow-hidden border-none shadow-3xl flex flex-col h-[90vh]">
        {/* HEADER - Matches requested Style */}
        <div className="bg-primary p-12 text-white flex-none">
          <DialogHeader>
            <DialogTitle className="text-4xl font-black uppercase tracking-tighter flex items-center gap-4">
              <Edit3 className="h-10 w-10" /> MODIFY ASSESSMENT
            </DialogTitle>
            <DialogDescription className="text-white/80 font-bold uppercase text-[11px] tracking-widest mt-3">
              UPDATE PARAMETERS AND DEADLINES FOR YOUR ASSIGNMENT
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-12 space-y-12 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">ASSESSMENT TITLE *</Label>
              <Input 
                value={title} 
                onChange={e => setTitle(e.target.value)} 
                required 
                className="h-16 rounded-2xl border-none bg-muted/10 px-8 font-bold text-lg focus:ring-primary/20 transition-all" 
              />
            </div>
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">CATEGORY *</Label>
              <Select value={type} onValueChange={(v: any) => setType(v)}>
                <SelectTrigger className="h-16 rounded-2xl border-none bg-muted/10 px-8 font-bold text-lg focus:ring-primary/20 transition-all">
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

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">INSTRUCTIONS</Label>
            <Textarea 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
              className="rounded-3xl p-8 border-primary/5 bg-white shadow-inner min-h-[160px] font-medium text-base focus:ring-primary/20 transition-all" 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-primary/5 pt-10">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">UPDATE DUE DATE</Label>
              <Input type="date" value={dueDateDate} onChange={e => setDueDateDate(e.target.value)} required className="h-14 rounded-2xl bg-muted/10 border-none font-bold" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">UPDATE DUE TIME</Label>
              <Input type="time" value={dueDateTime} onChange={e => setDueDateTime(e.target.value)} required className="h-14 rounded-2xl bg-muted/10 border-none font-bold" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-primary/60 ml-1">TOTAL POINTS</Label>
              <Input type="number" value={totalPoints} onChange={e => setTotalPoints(e.target.value)} required className="h-14 rounded-2xl bg-muted/10 border-none font-black text-xl text-center" />
            </div>
          </div>
        </div>

        {/* FOOTER - Grey Band Styles */}
        <div className="p-10 bg-muted/10 border-t border-primary/5 flex-none flex items-center justify-between px-16">
          <button 
            type="button" 
            onClick={onClose} 
            className="font-black uppercase text-sm tracking-[0.2em] text-foreground hover:text-primary transition-colors"
          >
            CANCEL
          </button>
          
          <Button 
            onClick={handleSubmit} 
            disabled={loading} 
            className="h-20 px-16 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-[0.2em] shadow-2xl shadow-primary/20 gap-4 transition-all active:scale-95 disabled:grayscale"
          >
            {loading ? <Loader2 className="animate-spin h-6 w-6" /> : <Save className="h-6 w-6" />}
            SAVE MODIFICATIONS
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}