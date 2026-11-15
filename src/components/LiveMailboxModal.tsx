import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Mail, RefreshCw, ExternalLink, Copy, Check, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

interface EmailRecord {
  id: string;
  to: string;
  subject: string;
  previewUrl: string | null;
  sent: boolean;
  html: string;
  timestamp: string;
}

export function LiveMailboxButton() {
  const [open, setOpen] = useState(false);
  const [emailCount, setEmailCount] = useState(0);

  const checkCount = async () => {
    try {
      const res = await apiFetch('/api/emails');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setEmailCount(list.length);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    checkCount();
    const interval = setInterval(checkCount, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-8 gap-1.5 text-xs font-semibold rounded-full border-border hover:bg-muted"
      >
        <Mail className="h-3.5 w-3.5 text-primary" />
        <span>Live Inbox</span>
        {emailCount > 0 && (
          <Badge variant="secondary" className="h-4 px-1.5 text-[10px] ml-0.5 bg-primary/15 text-primary">
            {emailCount}
          </Badge>
        )}
      </Button>
      <LiveMailboxModal open={open} onOpenChange={setOpen} />
    </>
  );
}

export default function LiveMailboxModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedHtml, setSelectedHtml] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchEmails = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/emails');
      if (res.ok) {
        const data = await res.json();
        setEmails(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchEmails();
    } else {
      setSelectedHtml(null);
    }
  }, [open]);

  const extractOtp = (subject: string, text: string) => {
    const match = subject.match(/\b\d{6}\b/) || (text && text.match(/\b\d{6}\b/));
    return match ? match[0] : null;
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Verification code copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-6 rounded-2xl bg-card border-border max-h-[85vh] flex flex-col">
        <DialogHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-display font-bold">Live Mailbox & OTP Hub</DialogTitle>
              <DialogDescription className="text-xs">
                Dispatched verification codes and booking confirmations
              </DialogDescription>
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={fetchEmails}
            disabled={loading}
            className="h-8 px-2 text-xs gap-1"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </DialogHeader>

        {selectedHtml ? (
          <div className="flex-1 overflow-auto space-y-3 py-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedHtml(null)}
              className="text-xs h-7"
            >
              ← Back to Emails List
            </Button>
            <div
              className="border border-border rounded-xl p-4 bg-white text-black text-sm overflow-auto"
              dangerouslySetInnerHTML={{ __html: selectedHtml }}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-auto space-y-3 py-3 pr-1">
            {emails.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground text-sm">
                No emails dispatched yet. Request an OTP or book a slot to see live messages here!
              </div>
            ) : (
              emails.map((em) => {
                const otp = extractOtp(em.subject, em.html);
                return (
                  <div
                    key={em.id}
                    className="p-3.5 rounded-xl border border-border bg-card/60 hover:bg-muted/40 transition-colors space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                          <span>{em.subject}</span>
                          {otp && (
                            <Badge className="bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 border-emerald-500/30 text-[11px] font-mono">
                              OTP: {otp}
                            </Badge>
                          )}
                        </div>
                        <div className="text-muted-foreground text-[11px] mt-0.5">
                          To: <span className="font-medium text-foreground">{em.to}</span> •{' '}
                          {new Date(em.timestamp).toLocaleTimeString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {otp && (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-7 text-[11px] px-2 gap-1 font-mono"
                            onClick={() => copyToClipboard(otp, em.id)}
                          >
                            {copiedId === em.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedId === em.id ? 'Copied' : 'Copy OTP'}</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => setSelectedHtml(em.html)}
                        >
                          <Eye className="h-3 w-3" />
                          <span>View HTML</span>
                        </Button>
                        {em.previewUrl && (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px] gap-1 text-primary border-primary/30"
                          >
                            <a href={em.previewUrl} target="_blank" rel="noreferrer">
                              <ExternalLink className="h-3 w-3" />
                              <span>Web Inbox</span>
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
