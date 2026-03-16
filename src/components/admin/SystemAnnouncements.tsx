
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { 
    Megaphone, 
    Send, 
    Users, 
    GraduationCap, 
    User, 
    Globe, 
    Trash2, 
    Loader2, 
    Clock, 
    CheckCircle2, 
    AlertCircle 
} from 'lucide-react';
import { 
    addAnnouncementAction, 
    getAnnouncementsAction, 
    deactivateAnnouncementAction 
} from '@/app/actions/dbActions';
import { Announcement } from '@/utils/storage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

export default function SystemAnnouncements() {
    const { user: admin } = useAuth();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [formData, setFormData] = useState({
        title: '',
        message: '',
        targetType: 'all' as Announcement['targetType'],
        targetUserId: ''
    });

    useEffect(() => {
        loadAnnouncements();
    }, []);

    const loadAnnouncements = async () => {
        setLoading(true);
        try {
            const data = await getAnnouncementsAction();
            setAnnouncements(data);
        } catch {
            toast.error("Failed to load broadcast history.");
        } finally {
            setLoading(false);
        }
    };

    const handleBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!admin) return;
        if (!formData.title || !formData.message) {
            toast.error("Please fill in the title and message.");
            return;
        }
        if (formData.targetType === 'specific' && !formData.targetUserId) {
            toast.error("Specific USN/EMP ID is required.");
            return;
        }

        setIsSaving(true);
        try {
            await addAnnouncementAction({
                senderId: admin.id,
                title: formData.title,
                message: formData.message,
                targetType: formData.targetType,
                targetUserId: formData.targetUserId || undefined
            });
            toast.success("Broadcast Signal Sent!");
            setFormData({ title: '', message: '', targetType: 'all', targetUserId: '' });
            loadAnnouncements();
        } catch {
            toast.error("Broadcast failure.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeactivate = async (id: string) => {
        try {
            await deactivateAnnouncementAction(id);
            toast.success("Announcement retired.");
            loadAnnouncements();
        } catch {
            toast.error("Action failed.");
        }
    };

    const getTargetIcon = (type: string) => {
        switch(type) {
            case 'all': return <Globe className="h-4 w-4" />;
            case 'students': return <GraduationCap className="h-4 w-4" />;
            case 'teachers': return <User className="h-4 w-4" />;
            case 'specific': return <Users className="h-4 w-4" />;
            default: return <Globe className="h-4 w-4" />;
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-24">
            <div>
                <h1 className="text-4xl font-black text-primary tracking-tighter uppercase leading-none">Broadcast Hub</h1>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.4em] mt-2">System-Wide Messaging Protocol</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Compose Section */}
                <div className="lg:col-span-5">
                    <Card className="rounded-[2.5rem] border-none shadow-2xl overflow-hidden bg-white sticky top-10">
                        <div className="h-3 bg-primary" />
                        <CardHeader className="p-10 pb-6">
                            <div className="flex items-center gap-4 mb-2">
                                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                    <Megaphone size={20} />
                                </div>
                                <CardTitle className="text-2xl font-black uppercase tracking-tight">COMPOSE SIGNAL</CardTitle>
                            </div>
                            <CardDescription className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Deploy a system-wide pop-up message</CardDescription>
                        </CardHeader>
                        <CardContent className="p-10 pt-0">
                            <form onSubmit={handleBroadcast} className="space-y-8">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Audience Target</Label>
                                    <Select 
                                        value={formData.targetType} 
                                        onValueChange={(v: any) => setFormData({...formData, targetType: v})}
                                    >
                                        <SelectTrigger className="h-14 rounded-2xl border-2 border-primary/5 font-black text-xs uppercase tracking-widest px-6 bg-muted/5">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-2xl">
                                            <SelectItem value="all" className="font-bold">GLOBAL (EVERYONE)</SelectItem>
                                            <SelectItem value="students" className="font-bold">STUDENTS ONLY</SelectItem>
                                            <SelectItem value="teachers" className="font-bold">FACULTY ONLY</SelectItem>
                                            <SelectItem value="specific" className="font-bold">SPECIFIC IDENTITY</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {formData.targetType === 'specific' && (
                                    <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                                        <Label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Target USN / EMP ID</Label>
                                        <Input 
                                            placeholder="Enter ID number..." 
                                            value={formData.targetUserId}
                                            onChange={e => setFormData({...formData, targetUserId: e.target.value})}
                                            className="h-14 rounded-xl border-2 border-primary/10 font-bold px-6"
                                        />
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Broadcast Title</Label>
                                    <Input 
                                        placeholder="e.g. MAINTENANCE ALERT" 
                                        value={formData.title}
                                        onChange={e => setFormData({...formData, title: e.target.value})}
                                        className="h-14 rounded-xl border-2 border-primary/10 font-bold px-6"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Signal Content</Label>
                                    <Textarea 
                                        placeholder="Type your message here..." 
                                        value={formData.message}
                                        onChange={e => setFormData({...formData, message: e.target.value})}
                                        className="rounded-2xl p-6 border-2 border-primary/10 min-h-[160px] font-medium"
                                    />
                                </div>

                                <Button 
                                    type="submit" 
                                    disabled={isSaving}
                                    className="w-full h-16 rounded-2xl bg-primary text-white font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-primary/20 transition-all active:scale-95 gap-3"
                                >
                                    {isSaving ? <Loader2 className="animate-spin" /> : <Send size={20} />}
                                    TRANSMIT SIGNAL
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                {/* History Section */}
                <div className="lg:col-span-7 space-y-8">
                    <div className="flex items-center gap-3">
                        <Clock className="text-primary/40 h-5 w-5" />
                        <h2 className="text-xl font-black uppercase tracking-widest text-muted-foreground">Broadcast Registry</h2>
                    </div>

                    {loading ? (
                        <div className="flex flex-col items-center justify-center p-32 space-y-4">
                            <Loader2 className="animate-spin h-12 w-12 text-primary" />
                            <p className="font-black uppercase text-[10px] tracking-widest text-muted-foreground">Syncing Communications...</p>
                        </div>
                    ) : announcements.length === 0 ? (
                        <div className="p-20 text-center border-4 border-dashed rounded-[3rem] border-primary/5 bg-white/50">
                            <Globe size={56} className="mx-auto text-primary opacity-10 mb-6" />
                            <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-[0.4em]">No active signals in memory</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {announcements.map(ann => (
                                <Card key={ann.id} className={cn(
                                    "rounded-[2.5rem] border-none shadow-xl transition-all group overflow-hidden",
                                    ann.active ? "bg-white" : "bg-muted/30 grayscale opacity-60"
                                )}>
                                    <div className="p-8 flex items-start gap-6">
                                        <div className={cn(
                                            "h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg",
                                            ann.active ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                                        )}>
                                            {getTargetIcon(ann.targetType)}
                                        </div>
                                        <div className="flex-1 space-y-2 overflow-hidden">
                                            <div className="flex items-center justify-between">
                                                <Badge variant="outline" className="font-black text-[9px] uppercase tracking-widest px-3 border-primary/10">
                                                    TO: {ann.targetType === 'specific' ? ann.targetUserId : ann.targetType.toUpperCase()}
                                                </Badge>
                                                <span className="text-[9px] font-bold text-muted-foreground uppercase">
                                                    {new Date(ann.createdAt).toLocaleString()}
                                                </span>
                                            </div>
                                            <h3 className="text-xl font-black uppercase tracking-tight text-primary leading-tight">{ann.title}</h3>
                                            <p className="text-sm font-medium text-slate-600 line-clamp-3 leading-relaxed">{ann.message}</p>
                                            
                                            <div className="flex items-center gap-4 pt-4">
                                                <div className="flex items-center gap-1.5">
                                                    <CheckCircle2 size={12} className="text-green-500" />
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{ann.dismissedBy.length} Acknowledged</span>
                                                </div>
                                                {ann.active && (
                                                    <button 
                                                        onClick={() => handleDeactivate(ann.id)}
                                                        className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-red-500 hover:underline transition-all"
                                                    >
                                                        <Trash2 size={12} />
                                                        End Broadcast
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
