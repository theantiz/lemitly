'use client';

import * as React from 'react';
import * as SheetPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X, Minus } from 'lucide-react';

import { cn } from '@/lib/utils';

const Sheet = SheetPrimitive.Root;

const SheetTrigger = SheetPrimitive.Trigger;

const SheetClose = SheetPrimitive.Close;

const SheetPortal = SheetPrimitive.Portal;

// ---------------------------------------------------------------------------
// Overlay
// ---------------------------------------------------------------------------
const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    className={cn(
      'fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]',
      'data-[state=open]:animate-in data-[state=closed]:animate-out',
      'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      'duration-200',
      className
    )}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

// ---------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------
const sheetVariants = cva(
  [
    'fixed z-50 flex flex-col bg-background shadow-2xl',
    'transition-all ease-out',
    'data-[state=open]:animate-in data-[state=closed]:animate-out',
    'data-[state=closed]:duration-200 data-[state=open]:duration-300',
  ].join(' '),
  {
    variants: {
      side: {
        top: [
          'inset-x-0 top-0 border-b border-border/60 rounded-b-2xl',
          'max-h-[90dvh]',
          // Safe area top
          'pt-[env(safe-area-inset-top)]',
          'data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top',
        ].join(' '),
        bottom: [
          // Mobile-first bottom sheet
          'inset-x-0 bottom-0 rounded-t-2xl border-t border-border/60',
          'max-h-[90dvh]',
          // Safe area bottom
          'pb-[env(safe-area-inset-bottom)]',
          'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
        ].join(' '),
        left: [
          'inset-y-0 left-0 h-full w-3/4 border-r border-border/60',
          'sm:max-w-sm',
          // Safe area left
          'pl-[env(safe-area-inset-left)]',
          'data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
        ].join(' '),
        right: [
          'inset-y-0 right-0 h-full w-3/4 border-l border-border/60',
          'sm:max-w-sm',
          // Safe area right
          'pr-[env(safe-area-inset-right)]',
          'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
        ].join(' '),
      },
    },
    defaultVariants: {
      side: 'right',
    },
  }
);

// ---------------------------------------------------------------------------
// SheetContent
// ---------------------------------------------------------------------------
interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  /** Show drag handle indicator (useful for bottom sheets) */
  showHandle?: boolean;
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(({ side = 'right', showHandle, className, children, ...props }, ref) => (
  <SheetPortal>
    <SheetOverlay />
    <SheetPrimitive.Content
      ref={ref}
      className={cn(sheetVariants({ side }), className)}
      {...props}
    >
      {/* Drag handle for bottom sheets */}
      {(showHandle || side === 'bottom') && (
        <div className="flex shrink-0 justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>
      )}

      {/* Content */}
      {children}

      {/* Close button — 44×44 touch target */}
      <SheetPrimitive.Close
        className={cn(
          'absolute right-4 top-4 z-10',
          'flex h-[44px] w-[44px] items-center justify-center rounded-xl',
          'text-muted-foreground transition-colors',
          'hover:bg-secondary hover:text-foreground',
          'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
          'disabled:pointer-events-none',
          // For bottom sheet with handle, move close button down slightly
          side === 'bottom' && 'top-3',
        )}
        aria-label="Close"
      >
        <X className="h-4 w-4" strokeWidth={2.5} />
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPortal>
));
SheetContent.displayName = SheetPrimitive.Content.displayName;

// ---------------------------------------------------------------------------
// SheetHeader
// ---------------------------------------------------------------------------
const SheetHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'flex shrink-0 flex-col gap-1',
      'px-6 pb-4 pt-4 pr-14',
      'border-b border-border/50',
      className
    )}
    {...props}
  />
);
SheetHeader.displayName = 'SheetHeader';

// ---------------------------------------------------------------------------
// SheetBody — scrollable content area
// ---------------------------------------------------------------------------
const SheetBody = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'flex-1 overflow-y-auto overscroll-contain',
      'p-4 sm:p-6',
      'space-y-4',
      className
    )}
    {...props}
  />
);
SheetBody.displayName = 'SheetBody';

// ---------------------------------------------------------------------------
// SheetFooter
// ---------------------------------------------------------------------------
const SheetFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'flex shrink-0 flex-col-reverse gap-3 sm:flex-row sm:justify-end sm:gap-2',
      'border-t border-border/50 px-6 pt-4',
      'pb-[max(1.25rem,env(safe-area-inset-bottom))]',
      className
    )}
    {...props}
  />
);
SheetFooter.displayName = 'SheetFooter';

// ---------------------------------------------------------------------------
// SheetTitle
// ---------------------------------------------------------------------------
const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn('text-xl font-semibold leading-tight text-foreground', className)}
    {...props}
  />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

// ---------------------------------------------------------------------------
// SheetDescription
// ---------------------------------------------------------------------------
const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export {
  Sheet,
  SheetPortal,
  SheetOverlay,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
