'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

// ---------------------------------------------------------------------------
// Overlay
// ---------------------------------------------------------------------------
const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      // Full-screen backdrop
      'fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]',
      // Animations
      'data-[state=open]:animate-in data-[state=closed]:animate-out',
      'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      'duration-200',
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

// ---------------------------------------------------------------------------
// Content — the responsive modal panel
// ---------------------------------------------------------------------------
const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** Pass true to suppress the built-in close button (e.g. when you render your own). */
    hideClose?: boolean;
    /** Size variant controlling max-width on desktop. Default = "default" (520px). */
    size?: 'default' | 'lg' | 'xl';
  }
>(({ className, children, hideClose = false, size = 'default', ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // ── Positioning ──────────────────────────────────────────────────
        'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',

        // ── Responsive width — never touch edges ─────────────────────────
        // Mobile: 16px margin on each side
        // Desktop: fixed max-width
        'w-[calc(100vw-32px)]',
        size === 'default' && 'sm:max-w-[520px]',
        size === 'lg'      && 'sm:max-w-[640px]',
        size === 'xl'      && 'sm:max-w-[768px]',

        // ── Height — never exceed viewport ───────────────────────────────
        'max-h-[90dvh]',

        // ── Layout — flex column so header/footer are fixed ───────────────
        'flex flex-col',

        // ── Visual ───────────────────────────────────────────────────────
        'rounded-2xl border border-border/60 bg-background shadow-2xl',

        // ── Open/Close animations — fade + scale in 180ms ────────────────
        'duration-200 ease-out',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
        'data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]',
        'data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]',

        className
      )}
      {...props}
    >
      {children}

      {/* Built-in close button — 44×44 touch target */}
      {!hideClose && (
        <DialogPrimitive.Close
          className={cn(
            // Position
            'absolute right-4 top-4 z-10',
            // Size & shape — 44×44 touch target
            'flex h-[44px] w-[44px] items-center justify-center rounded-xl',
            // Colors
            'text-muted-foreground transition-colors',
            'hover:bg-secondary hover:text-foreground',
            // Focus ring
            'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
            'disabled:pointer-events-none',
          )}
          aria-label="Close dialog"
        >
          <X className="h-4 w-4" strokeWidth={2.5} />
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

// ---------------------------------------------------------------------------
// Header — fixed at the top, never scrolls
// ---------------------------------------------------------------------------
const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      // Layout
      'flex shrink-0 flex-col gap-1',
      // Spacing — generous horizontal padding, leave room for close button
      'px-6 pb-4 pt-6 pr-14',
      // Visual separator
      'border-b border-border/50',
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = 'DialogHeader';

// ---------------------------------------------------------------------------
// Body — the scrollable content area between header and footer
// ---------------------------------------------------------------------------
const DialogBody = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      // Fill available space and scroll
      'flex-1 overflow-y-auto overscroll-contain',
      // Consistent padding: 24px desktop, 20px tablet, 16px mobile
      'p-4 sm:p-5 md:p-6',
      // Vertical rhythm
      'space-y-4',
      className
    )}
    {...props}
  />
);
DialogBody.displayName = 'DialogBody';

// ---------------------------------------------------------------------------
// Footer — fixed at the bottom, includes safe-area padding
// ---------------------------------------------------------------------------
const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      // Layout
      'flex shrink-0 flex-col-reverse gap-3 sm:flex-row sm:justify-end sm:gap-2',
      // Spacing — include safe-area-inset-bottom for Capacitor / iPhone
      'border-t border-border/50 px-6 pt-4',
      // Safe area bottom padding
      'pb-[max(1.25rem,env(safe-area-inset-bottom))]',
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = 'DialogFooter';

// ---------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------
const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      'text-xl font-semibold leading-tight tracking-tight text-foreground',
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

// ---------------------------------------------------------------------------
// Description
// ---------------------------------------------------------------------------
const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
