'use client'

import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

import { loginUser } from '@/store/authSlice'
import { RootState } from '@/store/store'
import EdexLogo from '@/components/ui/logo'

const schema = z.object({
  username: z.string().min(1, 'Login majburiy'),
  password: z.string().min(6, "Parol kamida 6 ta belgi bo'lishi kerak"),
})

type FormData = z.infer<typeof schema>

const ROLE_ROUTES: Record<string, string> = {
  ADMIN: '/dashboard',
  TEACHER: '/dashboard',
  STUDENT: '/dashboard',
}

export default function LoginPage() {
  const dispatch = useDispatch()
  const router = useRouter()
  const { loading, error, user } = useSelector((state: RootState) => state.auth)
  const [showPassword, setShowPassword] = useState(false)
  const [mounted, setMounted] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  useEffect(() => {
    setMounted(true)
    if (user) router.replace(ROLE_ROUTES[user.role] || '/dashboard')
  }, [user, router])

  const onSubmit = async (data: FormData) => {
    const action = await dispatch(loginUser(data) as any)
    if (loginUser.fulfilled.match(action)) {
      const role = action.payload.user.role
      router.push(ROLE_ROUTES[role] || '/dashboard')
    }
  }

  if (!mounted) return null

  return (
    <div className="flex items-center justify-center min-h-screen p-4 relative overflow-hidden">
      {/* Ambient background */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.06] blur-[140px] pointer-events-none"
        style={{ background: 'var(--c-accent)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-[0.04] blur-[100px] pointer-events-none"
        style={{ background: 'var(--c-accent2)' }} />

      <div className="w-full max-w-[400px] animate-fade-up">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
           <img src="/img/h.png" alt="image"  width={48} height={48}/>
          </div>
          <p className="text-sm mt-1.5" style={{ color: 'var(--c-muted)' }}>
            Tizimga kirish uchun ma&apos;lumotlaringizni kiriting
          </p>
        </div>

        {/* Form Card */}
        <div className="rounded-3xl p-8 border" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">

            {/* Username */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase tracking-widest" style={{ color: 'var(--c-muted)' }}>
                Login
              </label>
              <input
                {...register('username')}
                type="text"
                placeholder="username"
                autoComplete="username"
                className="w-full rounded-2xl px-5 py-3.5 text-sm font-medium outline-none border transition-all duration-200"
                style={{
                  background: 'var(--c-surface)',
                  borderColor: errors.username ? 'var(--c-red)' : 'var(--c-border)',
                  color: 'var(--c-text)',
                }}
                onFocus={e => {
                  if (!errors.username) e.target.style.borderColor = 'var(--c-accent)'
                }}
                onBlur={e => {
                  if (!errors.username) e.target.style.borderColor = 'var(--c-border)'
                }}
              />
              {errors.username && (
                <p className="text-xs font-medium pl-1" style={{ color: 'var(--c-red)' }}>
                  {errors.username.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase tracking-widest" style={{ color: 'var(--c-muted)' }}>
                Parol
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full rounded-2xl px-5 py-3.5 pr-14 text-sm font-medium outline-none border transition-all duration-200"
                  style={{
                    background: 'var(--c-surface)',
                    borderColor: errors.password ? 'var(--c-red)' : 'var(--c-border)',
                    color: 'var(--c-text)',
                  }}
                  onFocus={e => {
                    if (!errors.password) e.target.style.borderColor = 'var(--c-accent)'
                  }}
                  onBlur={e => {
                    if (!errors.password) e.target.style.borderColor = 'var(--c-border)'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-lg transition-colors"
                  style={{ color: 'var(--c-muted)' }}
                >
                  {showPassword
                    ? <EyeOff size={18} strokeWidth={1.8} />
                    : <Eye size={18} strokeWidth={1.8} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs font-medium pl-1" style={{ color: 'var(--c-red)' }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* API Error */}
            {error && (
              <div className="rounded-2xl px-4 py-3 text-sm font-medium text-center"
                style={{ background: 'rgba(225, 112, 85, 0.08)', color: 'var(--c-red)', border: '1px solid rgba(225, 112, 85, 0.2)' }}>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl font-black text-sm uppercase tracking-widest text-white flex items-center justify-center gap-2 transition-all active:scale-[0.98] mt-2"
              style={{
                background: loading
                  ? 'var(--c-border)'
                  : 'linear-gradient(135deg, var(--c-accent) 0%, #8b5cf6 100%)',
                boxShadow: loading ? 'none' : '0 8px 32px rgba(108, 92, 231, 0.35)',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading && <Loader2 size={17} className="animate-spin" />}
              {loading ? 'Kirilmoqda...' : 'Kirish'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--c-border)' }}>
          Koordinator panel {new Date().getFullYear()}
        </p>
      </div>
    </div>
  )
}
