'use client';

import { motion } from 'framer-motion';
import { Radar } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  onAddGmail?: () => void;
}

export function EmptyState({ onAddGmail }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-16 text-center"
    >
      <div className="relative mb-6">
        <div className="absolute inset-0 -z-10 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-border bg-secondary">
          <Radar className="h-9 w-9 text-muted-foreground" />
        </div>
      </div>
      <h3 className="text-lg font-semibold">No trackers yet</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Add your first Gmail account to start tracking AI limits across OpenAI Codex Free tier
        and Antigravity Free tier.
      </p>
      <Button className="mt-6" onClick={onAddGmail}>
        Add Gmail
      </Button>
    </motion.div>
  );
}
