'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2, LogIn } from 'lucide-react';
import { AuthPageHeader } from '@/components/auth/AuthPageHeader';
import { AuthField } from '@/components/auth/AuthField';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/api/client';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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

  return (
    <div className="flex flex-col gap-8">
      <AuthPageHeader
        icon={LogIn}
        title="Welcome back"
        description="Sign in to manage your cooldown trackers"
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField
          id="email"
          label="Email"
          icon={LogIn}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@antiz.xyz"
        />

        <AuthField
          id="password"
          label="Password"
          icon={LogIn}
          type="password"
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
