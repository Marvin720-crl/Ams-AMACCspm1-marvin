'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { 
    getAnnouncementsAction, 
    dismissAnnouncementAction 
} from '@/app/actions/dbActions';
import { Announcement } from '@/utils/storage';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription,
    DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Megaphone, Bell, CheckCircle2, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function AnnouncementPopup() {
    const { user } = useAuth();
    const [activeAnn, setActiveAnn] = useState<Announcement | null>(null);
    const [isOpen, setIsOpen] = useState(false);

    const checkAnnouncements = useCallback(async () => {
        if (!user) return;
        
        try {
            const all = await getAnnouncementsAction();
            const active = all.filter(a => a.active && !a.dismissedBy.includes(user.id));
            
            if (active.length > 0) {
                // Find first announcement that matches user target
                const targetAnn = active.find(a => {
                    if (a.targetType === 'all') return true;
                    if (a.targetType === 'students' && user.role === 'student') return true;
                    if (a.targetType === 'teachers' && user.role === 'teacher') return true;
                    if (a.targetType === 'specific' && a.targetUserId === user.id) return true;
                    return false;
                });

                if (targetAnn) {
                    setActiveAnn(targetAnn);
                    setIsOpen(true);
                }
            }
        } catch (e) {
            console.error("Announcement check failed", e);
        }
    }, [user]);

    useEffect(() => {
        checkAnnouncements();
        // Poll every 15 seconds for new signals
        const interval = setInterval(checkAnnouncements, 15000);
        return () => clearInterval(interval);
    }, [checkAnnouncements]);

    const handleDismiss = async () => {
        if (!activeAnn || !user) return;
        try {
            await dismissAnnouncementAction(activeAnn.id, user.id);
            setIsOpen(false);
            // Small delay before clearing state for animation
            setTimeout(() => setActiveAnn(null), 300);
        } catch {
            setIsOpen(false);
        }
    };

    if (!activeAnn) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(val) => { if(!val) handleDismiss(); }}>
            <DialogContent className="sm:max-w-2xl md:max-w-3xl p-0 overflow-hidden border-none rounded-[3rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] z-[150] bg-white">
                <div className="bg-primary p-12 text-white relative overflow-hidden">
                    {/* Decorative Background Elements */}
                    <div className="absolute -top-10 -right-10 opacity-10 rotate-12 pointer-events-none">
                        <Megaphone size={200} />
                    </div>
                    <div className="absolute -bottom-10 -left-10 opacity-5 pointer-none pointer-events-none">
                        <ShieldCheck size={150} />
                    </div>

                    <div className="relative z-10">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="h-14 w-14 rounded-2xl bg-white/20 backdrop-blur-xl flex items-center justify-center border border-white/20 shadow-2xl">
                                <Bell className="h-8 w-8 text-white animate-bounce" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-[0.4em] opacity-60">Priority Signal</p>
                                <h3 className="text-sm font-black uppercase tracking-widest mt-1">Broadcast Incoming</h3>
                            </div>
                        </div>
                        
                        <DialogHeader>
                            <DialogTitle className="text-4xl font-black uppercase tracking-tighter leading-tight text-white drop-shadow-lg">
                                {activeAnn.title}
                            </DialogTitle>
                        </DialogHeader>
                    </div>
                </div>

                <div className="p-12 space-y-8 bg-white">
                    {/* Scrollable Message Area */}
                    <div className="bg-muted/20 p-8 rounded-[2rem] border-2 border-primary/5 max-h-[400px] overflow-y-auto no-scrollbar shadow-inner">
                        <p className="text-lg font-bold text-slate-700 leading-relaxed whitespace-pre-wrap italic">
                            "{activeAnn.message}"
                        </p>
                    </div>

                    <div className="flex flex-col items-center gap-6">
                        <Button 
                            onClick={handleDismiss}
                            className="w-full h-20 rounded-2xl bg-primary text-white font-black uppercase text-sm tracking-[0.3em] shadow-2xl shadow-primary/20 transition-all active:scale-95 gap-3"
                        >
                            <CheckCircle2 size={24} />
                            ACKNOWLEDGE SIGNAL
                        </Button>
                        <p className="text-[9px] font-black text-muted-foreground/40 uppercase tracking-[0.2em]">
                            Transmitted by: System Authority • {new Date(activeAnn.createdAt).toLocaleDateString()}
                        </p>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}