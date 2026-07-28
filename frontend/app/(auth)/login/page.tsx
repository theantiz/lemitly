'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthPageHeader } from '@/components/auth/AuthPageHeader';
import { AuthField } from '@/components/auth/AuthField';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/api/client';
import { cn } from '@/lib/utils';

/** Pulsing placeholder bone */
function Bone({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-xl bg-white/[0.07]', className)} />
  );
}

/** Skeleton that looks exactly like the login form while session check runs */
function LoginSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      {/* Title + subtitle */}
      <div className="space-y-3 text-center">
        <Bone className="mx-auto h-7 w-40" />
        <Bone className="mx-auto h-4 w-56" />
      </div>

      {/* Form fields */}
      <div className="space-y-5">
        {/* Email */}
        <div className="space-y-2">
          <Bone className="h-4 w-12 rounded-lg" />
          <Bone className="h-11 w-full rounded-xl" />
        </div>

        {/* Password */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Bone className="h-4 w-16 rounded-lg" />
            <Bone className="h-3.5 w-24 rounded-lg" />
          </div>
          <Bone className="h-11 w-full rounded-xl" />
        </div>

        {/* Sign in button */}
        <Bone className="h-11 w-full rounded-xl" />
      </div>

      {/* Footer link */}
      <Bone className="mx-auto h-4 w-44 rounded-lg" />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await login(email, password);
      toast.success('Welcome back!');
      router.push('/');
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setLoading(false);
    }
  };

  // Show skeleton while session check is running on app open
  if (isLoading) {
    return <LoginSkeleton />;
  }

  return (
    <div className="flex flex-col gap-8">
      <AuthPageHeader
        title="Welcome back"
        description="Sign in to manage your cooldown trackers"
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField
          id="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@email.com"
        />

        <AuthField
          id="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          labelAction={
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Forgot password?
            </Link>
          }
          endAdornment={
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          }
        />

        <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl" size="lg">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-medium text-foreground transition-colors hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
