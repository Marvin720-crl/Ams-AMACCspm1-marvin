
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, CheckCircle, XCircle, Loader2, School, Pencil, AlertCircle } from 'lucide-react';
import { getTermsAction, addTermAction, endTermAction, updateTermAction, getTermEnrollmentsAction, updateTermEnrollmentAction, getUsersAction } from '@/app/actions/dbActions';
import { Term, TermEnrollment, User } from '@/utils/storage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';

export default function TermManagement() {
    const [terms, setTerms] = useState<Term[]>([]);
    const [enrollments, setEnrollments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [batchProcessing, setBatchProcessing] = useState(false);
    
    // New Term Form
    const [newTermName, setNewTermName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    
    const [isSaving, setIsSaving] = useState(false);
    const [termToEnd, setTermToEnd] = useState<Term | null>(null);

    // Edit Term States
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [editingTerm, setEditingTerm] = useState<Term | null>(null);
    const [editTermName, setEditTermName] = useState('');
    const [editStartDate, setEditStartDate] = useState('');
    const [editEndDate, setEditEndDate] = useState('');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [allTerms, allTermEnrollments, allUsers] = await Promise.all([
                getTermsAction(),
                getTermEnrollmentsAction(),
                getUsersAction()
            ]);
            
            // Automatic End Term Logic
            const now = new Date();
            let autoEndedCount = 0;
            for (const term of allTerms) {
                if (term.status === 'active' && term.endDate) {
                    const termEndDate = new Date(term.endDate + 'T23:59:59');
                    if (now > termEndDate) {
                        await endTermAction(term.id);
                        autoEndedCount++;
                    }
                }
            }

            // Refetch if any term was auto-ended
            const finalTerms = autoEndedCount > 0 ? await getTermsAction() : allTerms;
            if (autoEndedCount > 0) {
                toast.info(`${autoEndedCount} term(s) automatically finalized based on end date.`);
            }

            const populatedEnrollments = allTermEnrollments.map(en => {
                const student = allUsers.find(u => u.id === en.studentId);
                const term = finalTerms.find(t => t.id === en.termId);
                return { ...en, studentName: student?.name, termName: term?.name };
            });

            setTerms(finalTerms.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
            setEnrollments(populatedEnrollments.sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()));
        } catch (e) {
            toast.error("Failed to load term data.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleAddTerm = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTermName.trim() || !startDate || !endDate) {
            toast.error("Mangyaring punan ang lahat ng fields (Pangalan, Start, at End date).");
            return;
        }
        setIsSaving(true);
        try {
            await addTermAction(newTermName, startDate, endDate);
            toast.success("New Term Activated!");
            setNewTermName('');
            setStartDate('');
            setEndDate('');
            fetchData();
        } catch (e) {
            toast.error("Failed to create term.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleUpdateTerm = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTerm || !editTermName.trim() || !editStartDate || !editEndDate) {
            toast.error("Mangyaring punan ang lahat ng fields.");
            return;
        }
        setIsSaving(true);
        try {
            await updateTermAction(editingTerm.id, {
                name: editTermName,
                startDate: editStartDate,
                endDate: editEndDate
            });
            toast.success("Term identity updated.");
            setIsEditDialogOpen(false);
            fetchData();
        } catch (e) {
            toast.error("Failed to update term.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleEndTerm = async () => {
        if (!termToEnd) return;
        setLoading(true);
        try {
            await endTermAction(termToEnd.id);
            toast.success(`Term ${termToEnd.name} has been finalized and archived.`);
            setTermToEnd(null);
            fetchData();
        } catch (e) {
            toast.error("Failed to end term.");
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateEnrollment = async (id: string, status: 'approved' | 'rejected') => {
        try {
            await updateTermEnrollmentAction(id, status);
            toast.success(`Enrollment ${status}.`);
            fetchData();
        } catch (e) {
            toast.error("Action failed.");
        }
    };

    const handleApproveAllEnrollments = async () => {
        const pending = enrollments.filter(e => e.status === 'pending');
        if (pending.length === 0) return;
        if (!confirm(`Authorize all ${pending.length} pending term enrollment requests?`)) return;

        setBatchProcessing(true);
        let successCount = 0;
        try {
            for (const en of pending) {
                await updateTermEnrollmentAction(en.id, 'approved');
                successCount++;
            }
            toast.success(`Batch Success: Authorized ${successCount} term enrollments.`);
            fetchData();
        } catch (e) {
            toast.error("Batch processing failed.");
        } finally {
            setBatchProcessing(false);
        }
    };

    if (loading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin text-primary" /></div>;

    const pendingEnrollments = enrollments.filter(e => e.status === 'pending');

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            {/* Screenshot Header Style */}
            <div>
                <h1 className="text-[3.5rem] font-black text-primary tracking-tighter uppercase leading-none">Term Management</h1>
                <p className="text-[11px] font-black text-muted-foreground uppercase tracking-[0.4em] mt-2">Academic Cycle Control</p>
            </div>

            <div className="max-w-4xl space-y-10">
                {/* Create Card - Exact Pic Match */}
                <Card className="rounded-[3rem] border-none shadow-2xl overflow-hidden bg-white">
                    <div className="h-3 bg-primary" />
                    <CardHeader className="p-10 pb-6">
                        <CardTitle className="text-2xl font-black uppercase tracking-tight">CREATE NEW TERM</CardTitle>
                        <CardDescription className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Add a new academic period</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-8">
                        <form onSubmit={handleAddTerm} className="space-y-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Term Label</Label>
                                <Input 
                                    value={newTermName} 
                                    onChange={e => setNewTermName(e.target.value)} 
                                    placeholder="e.g. SY 2025-2026 (2553) 2nd Trimester" 
                                    required 
                                    className="h-16 rounded-2xl border-2 border-black/5 bg-white px-8 font-bold text-lg focus:border-primary transition-all placeholder:text-muted-foreground/30"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Lifecycle Start Date</Label>
                                    <Input 
                                        type="date"
                                        value={startDate}
                                        onChange={e => setStartDate(e.target.value)}
                                        required
                                        className="h-14 rounded-xl border-black/5 bg-muted/10 font-bold"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Automatic End/Finalization Date</Label>
                                    <Input 
                                        type="date"
                                        value={endDate}
                                        onChange={e => setEndDate(e.target.value)}
                                        required
                                        className="h-14 rounded-xl border-black/5 bg-muted/10 font-bold"
                                    />
                                </div>
                            </div>

                            <Button type="submit" className="w-full h-16 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-widest shadow-2xl shadow-primary/20 transition-all active:scale-95" disabled={isSaving}>
                                {isSaving ? <Loader2 className="animate-spin" /> : <Plus className="mr-3 h-5 w-5" />}
                                Activate New Term
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Active Trimesters Section - Exact Pic Match */}
                <div className="space-y-6">
                    <div className="bg-primary/5 rounded-[3rem] p-10 border border-primary/5">
                        <div className="flex items-center gap-4 mb-8">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                <School size={20} />
                            </div>
                            <h2 className="text-xl font-black uppercase tracking-widest text-primary">ACTIVE TRIMESTERS</h2>
                        </div>

                        <div className="space-y-4">
                            {terms.filter(t => t.status === 'active').length === 0 ? (
                                <div className="p-12 text-center text-muted-foreground bg-white/50 border-2 border-dashed rounded-[2.5rem]">No active terms. Create one to begin.</div>
                            ) : (
                                terms.filter(t => t.status === 'active').map(term => (
                                    <div key={term.id} className="p-8 rounded-[2rem] bg-white border border-black/5 flex items-center justify-between gap-6 shadow-xl group transition-all hover:border-primary/20">
                                        <div className="flex-1 overflow-hidden">
                                            <p className="font-black text-xl text-foreground uppercase tracking-tight truncate">{term.name}</p>
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
                                                <Calendar className="h-3 w-3 text-primary" />
                                                {term.startDate} to {term.endDate}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <button 
                                                className="h-12 w-12 rounded-full flex items-center justify-center text-muted-foreground hover:bg-primary/5 hover:text-primary transition-all active:scale-90"
                                                onClick={() => {
                                                    setEditingTerm(term);
                                                    setEditTermName(term.name);
                                                    setEditStartDate(term.startDate || '');
                                                    setEditEndDate(term.endDate || '');
                                                    setIsEditDialogOpen(true);
                                                }}
                                            >
                                                <Pencil className="h-5 w-5" />
                                            </button>
                                            
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="destructive" className="h-12 px-8 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-red-900/10" onClick={() => setTermToEnd(term)}>
                                                        End Term
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent className="rounded-[2.5rem] p-10">
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle className="text-2xl font-black text-primary uppercase">MANUAL FINALIZATION?</AlertDialogTitle>
                                                        <AlertDialogDescription className="text-base font-bold text-muted-foreground mt-4" asChild>
                                                            <div>
                                                                Ending <strong>"{termToEnd?.name}"</strong> will:
                                                                <ul className="list-disc ml-6 mt-4 space-y-2 text-sm">
                                                                    <li>Finalize all student grades across all subjects.</li>
                                                                    <li>Archive this trimester to permanent history.</li>
                                                                    <li>Clear active course loads for faculty.</li>
                                                                </ul>
                                                            </div>
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter className="mt-8 gap-3">
                                                        <AlertDialogCancel className="h-14 rounded-2xl font-black uppercase text-xs tracking-widest">Abort</AlertDialogCancel>
                                                        <AlertDialogAction onClick={handleEndTerm} className="h-14 rounded-2xl bg-destructive text-white font-black uppercase text-xs tracking-widest shadow-xl">Finalize & End Term</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Sub-tabs for Enrollments & History */}
                <Tabs defaultValue="pending">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
                        <TabsList className="bg-white border-2 border-primary/5 h-14 p-1.5 rounded-full inline-flex">
                            <TabsTrigger value="pending" className="rounded-full px-8 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white">Enrollment Requests ({pendingEnrollments.length})</TabsTrigger>
                            <TabsTrigger value="history" className="rounded-full px-8 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white">Archive Registry</TabsTrigger>
                        </TabsList>
                        
                        {pendingEnrollments.length > 0 && (
                            <Button 
                                onClick={handleApproveAllEnrollments} 
                                disabled={batchProcessing}
                                className="h-12 px-8 rounded-full bg-green-600 hover:bg-green-700 text-white font-black uppercase text-[10px] tracking-widest gap-2 shadow-xl shadow-green-900/10"
                            >
                                {batchProcessing ? <Loader2 className="animate-spin h-4 w-4" /> : <CheckCircle size={18} />}
                                Authorize All ({pendingEnrollments.length})
                            </Button>
                        )}
                    </div>
                    
                    <TabsContent value="pending">
                        <div className="space-y-4">
                            {pendingEnrollments.length === 0 && <div className="p-12 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 bg-white/50 border-2 border-dashed rounded-[2.5rem]">Registry Clear</div>}
                            {pendingEnrollments.map(en => (
                                <div key={en.id} className="p-8 rounded-[2.5rem] bg-white border border-black/5 shadow-xl flex items-center justify-between">
                                    <div className="flex items-center gap-6">
                                        <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary"><School /></div>
                                        <div>
                                            <p className="font-black text-xl leading-none uppercase tracking-tight">{en.studentName}</p>
                                            <p className="text-[10px] font-bold text-primary uppercase mt-2 tracking-widest">REQUESTING ENTRY: {en.termName}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <Button className="h-12 px-8 rounded-xl bg-green-600 hover:bg-green-700 text-white font-black uppercase text-[10px] tracking-widest shadow-lg shadow-green-900/10" onClick={() => handleUpdateEnrollment(en.id, 'approved')}>Authorize</Button>
                                        <Button variant="destructive" className="h-12 px-8 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-red-900/10" onClick={() => handleUpdateEnrollment(en.id, 'rejected')}>Deny</Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </TabsContent>

                    <TabsContent value="history">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {terms.map(term => (
                                <div key={term.id} className="p-8 rounded-[2.5rem] bg-white border border-black/5 shadow-xl relative group overflow-hidden">
                                    <div className={`absolute top-0 right-0 px-6 py-2 rounded-bl-2xl font-black uppercase text-[9px] tracking-[0.2em] text-white ${term.status === 'active' ? 'bg-green-500' : 'bg-slate-400'}`}>
                                        {term.status}
                                    </div>
                                    <School className="h-10 w-10 text-primary opacity-20 mb-6" />
                                    <h3 className="font-black text-2xl mb-2 uppercase tracking-tighter leading-tight">{term.name}</h3>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">LIFECYCLE: {term.startDate} - {term.endDate}</p>
                                    {term.endedAt && <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mt-2">ARCHIVED: {new Date(term.endedAt).toLocaleDateString()}</p>}
                                </div>
                            ))}
                        </div>
                    </TabsContent>
                </Tabs>
            </div>

            {/* Edit Term Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent className="rounded-[2.5rem] p-0 overflow-hidden border-none shadow-3xl">
                    <div className="bg-primary p-10 text-white">
                        <DialogHeader>
                            <DialogTitle className="text-3xl font-black uppercase tracking-tight">Modify Term Identity</DialogTitle>
                            <DialogDescription className="text-white/70 font-bold text-[10px] uppercase tracking-widest mt-2">Update the identity and lifecycle for this academic period</DialogDescription>
                        </DialogHeader>
                    </div>
                    <form onSubmit={handleUpdateTerm} className="p-10 space-y-8 bg-white max-h-[70vh] overflow-y-auto no-scrollbar">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Updated Label</Label>
                            <Input 
                                value={editTermName} 
                                onChange={e => setEditTermName(e.target.value)} 
                                required 
                                className="h-16 rounded-2xl border-black/5 bg-muted/10 font-bold px-8 text-lg"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Lifecycle Start Date</Label>
                                <Input 
                                    type="date"
                                    value={editStartDate}
                                    onChange={e => setEditStartDate(e.target.value)}
                                    required
                                    className="h-14 rounded-xl border-black/5 bg-muted/10 font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Automatic End/Finalization Date</Label>
                                <Input 
                                    type="date"
                                    value={editEndDate}
                                    onChange={e => setEditEndDate(e.target.value)}
                                    required
                                    className="h-14 rounded-xl border-black/5 bg-muted/10 font-bold"
                                />
                            </div>
                        </div>

                        <DialogFooter className="gap-3 pt-4 flex items-center justify-between">
                            <DialogClose asChild><button type="button" className="font-black uppercase text-xs tracking-[0.2em] text-foreground hover:text-primary transition-colors">CANCEL</button></DialogClose>
                            <Button type="submit" disabled={isSaving} className="h-16 px-10 rounded-2xl bg-primary text-white font-black uppercase text-xs tracking-widest shadow-xl">
                                {isSaving ? <Loader2 className="animate-spin" /> : "Publish Update"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
