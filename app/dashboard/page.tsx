'use client'
import { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Users2, Plus, Minus, Trash2, UserPlus, Loader2, X, Search,
  CheckCircle2, UserCheck, Users, History, Calendar, LogOut,
  Loader, Check, Zap, TrendingUp
} from 'lucide-react'
import { logout } from '@/store/authSlice'
import { RootState } from '@/store/store'

const API_BASE_URL = process.env.NEXT_PUBLIC_BASE_API

function ConfirmModal({ message, onConfirm, onCancel }: { message: string, onConfirm: () => void, onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}>
      {/* Mobile: bottom sheet style, Desktop: centered */}
      <div className="rounded-3xl p-8 border w-full max-w-sm animate-scale-in" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
        <p className="text-center font-semibold mb-8 text-base" style={{ color: 'var(--c-text)' }}>{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3.5 rounded-2xl font-bold text-sm transition-all" style={{ background: 'var(--c-surface)', color: 'var(--c-muted)' }}>
            Bekor
          </button>
          <button onClick={onConfirm} className="flex-1 py-3.5 rounded-2xl font-bold text-sm text-white transition-all" style={{ background: 'var(--c-red)', boxShadow: '0 4px 20px rgba(225, 112, 85, 0.3)' }}>
            Tasdiqlash
          </button>
        </div>
      </div>
    </div>
  )
}

function useConfirm() {
  const [state, setState] = useState<{ message: string, resolve: (v: boolean) => void } | null>(null)
  const confirm = (message: string): Promise<boolean> => new Promise(resolve => setState({ message, resolve }))
  const handleConfirm = () => { state?.resolve(true); setState(null) }
  const handleCancel = () => { state?.resolve(false); setState(null) }
  const ConfirmUI = state ? <ConfirmModal message={state.message} onConfirm={handleConfirm} onCancel={handleCancel} /> : null
  return { confirm, ConfirmUI }
}

export default function DashboardPage() {
  const router = useRouter()
  const dispatch = useDispatch()
  const { confirm, ConfirmUI } = useConfirm()
  const { user, token: reduxToken } = useSelector((state: RootState) => state.auth)
  const [groups, setGroups] = useState<any[]>([])
  const [newGroupName, setNewGroupName] = useState('')
  const [loading, setLoading] = useState(true)
  const [btnLoading, setBtnLoading] = useState(false)

  const [showAddModal, setShowAddModal] = useState(false)
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [showArchiveModal, setShowArchiveModal] = useState(false)
  const [showPointModal, setShowPointModal] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<any>(null)
  const [students, setStudents] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [pointAction, setPointAction] = useState<{ type: 'plus' | 'minus', target: 'group' | 'student', id: number | null }>({ type: 'plus', target: 'group', id: null })
  const [pointValue, setPointValue] = useState('')
  const [pointDesc, setPointDesc] = useState('')
  const [logs, setLogs] = useState<any[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [limitLoading, setLimitLoading] = useState(false)

  const [selectedLogIds, setSelectedLogIds] = useState<number[]>([])

  const token = () => reduxToken || (typeof window !== 'undefined' ? localStorage.getItem('token') : null)
  const authHeader = () => ({ Authorization: `Bearer ${token()}` })

  useEffect(() => {
    const t = token()
    if (!t) { router.replace('/login'); return }
    fetchGroups()
  }, [])

  const fetchGroups = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/groups`, { headers: authHeader() })
      setGroups(res.data)
    } catch {
      toast.error('Guruhlarni yuklashda xatolik')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    dispatch(logout())
    router.replace('/login')
  }

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return toast.error('Nom kiriting')
    setBtnLoading(true)
    try {
      await axios.post(`${API_BASE_URL}/groups`, { name: newGroupName }, { headers: authHeader() })
      setNewGroupName('')
      fetchGroups()
      toast.success('Guruh yaratildi')
    } catch {
      toast.error('Xatolik yuz berdi')
    } finally {
      setBtnLoading(false)
    }
  }

  const handleDeleteGroup = async (id: number) => {
    const ok = await confirm("Guruhni o'chirmoqchimisiz?")
    if (!ok) return
    try {
      await axios.delete(`${API_BASE_URL}/groups/${id}`, { headers: authHeader() })
      fetchGroups()
      toast.success("Guruh o'chirildi")
    } catch {
      toast.error("Guruhda o'quvchilar bo'lishi mumkin")
    }
  }

  // ── Kunlik limit tekshiruvi ──────────────────────────────────────────
  const DAILY_MAX_POINTS = 200   // bir o'quvchiga kuniga max ±200 ball
  const DAILY_MAX_TIMES  = 3    // bir o'quvchiga kuniga max 3 marta

  const isToday = (dateStr: string) => {
    const d = new Date(dateStr)
    const now = new Date()
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth()    === now.getMonth()    &&
      d.getDate()     === now.getDate()
    )
  }

  const checkStudentDailyLimit = async (studentId: number, newPoints: number): Promise<boolean> => {
    try {
      // Barcha loglarni yuklash (groupId yo'q — student loglarini olish uchun)
      const res = await axios.get(`${API_BASE_URL}/points/logs?studentId=${studentId}`, { headers: authHeader() })
      const todayLogs: any[] = (res.data as any[]).filter((l: any) => isToday(l.createdAt))

      // 1. Kunlik marta soni
      if (todayLogs.length >= DAILY_MAX_TIMES) {
        toast.error(`⛔ Bu o'quvchiga bugun allaqachon ${DAILY_MAX_TIMES} marta ball berilgan!`, { duration: 4000 })
        return false
      }

      // 2. Kunlik yig'indi (mutlaq qiymat)
      const todayTotal = todayLogs.reduce((sum: number, l: any) => sum + Math.abs(l.points), 0)
      if (todayTotal + Math.abs(newPoints) > DAILY_MAX_POINTS) {
        const remaining = DAILY_MAX_POINTS - todayTotal
        toast.error(
          remaining <= 0
            ? `⛔ Bu o'quvchiga bugunlik ${DAILY_MAX_POINTS} ball limiti to'ldi!`
            : `⛔ Bugun faqat ${remaining} ball qolgan (limit: ${DAILY_MAX_POINTS})`,
          { duration: 4000 }
        )
        return false
      }

      return true
    } catch {
      // Agar log so'rovi ishlamasa — davom etamiz (backend o'zi cheklaydi)
      return true
    }
  }
  // ────────────────────────────────────────────────────────────────────

  const handlePointSubmit = async () => {
    if (!pointValue || Number(pointValue) <= 0) return toast.error('Ball miqdorini kiriting')

    const finalPoints = pointAction.type === 'plus' ? Number(pointValue) : -Number(pointValue)

    // O'quvchiga ball berishda kunlik limitni tekshir
    if (pointAction.target === 'student' && pointAction.id) {
      setLimitLoading(true)
      const allowed = await checkStudentDailyLimit(pointAction.id, finalPoints)
      setLimitLoading(false)
      if (!allowed) return
    }

    try {
      const payload: any = { points: finalPoints, description: pointDesc || "Hulkaroy tomonidan o'zgartirildi" }
      if (pointAction.target === 'group') payload.groupId = pointAction.id
      else payload.studentId = pointAction.id
      await axios.post(`${API_BASE_URL}/points/admin/adjust`, payload, { headers: authHeader() })
      toast.success('Ball yozildi ✅')
      setShowPointModal(false)
      setPointValue('')
      setPointDesc('')
      fetchGroups()
      if (showMembersModal) openMembersModal(selectedGroup)
    } catch {
      toast.error('Xatolik yuz berdi')
    }
  }

  const openArchive = async (group: any) => {
    setSelectedGroup(group)
    setShowArchiveModal(true)
    setLogsLoading(true)
    setSelectedLogIds([])
    try {
      const res = await axios.get(`${API_BASE_URL}/points/logs?groupId=${group.id}`, { headers: authHeader() })
      setLogs(res.data)
    } catch {
      toast.error("Tarixni yuklab bo'lmadi")
    } finally {
      setLogsLoading(false)
    }
  }

  const cancelPointLogs = async (ids: number | number[]) => {
    const targetIds = Array.isArray(ids) ? ids : [ids]
    if (!targetIds.length) return
    const ok = await confirm(targetIds.length === 1 ? 'Ushbu ballni bekor qilmoqchimisiz?' : `Tanlangan ${targetIds.length} ta ballni bekor qilmoqchimisiz?`)
    if (!ok) return
    try {
      await Promise.all(targetIds.map(id => axios.delete(`${API_BASE_URL}/points/admin/cancel/${id}`, { headers: authHeader() })))
      setLogs(prev => prev.filter(l => !targetIds.includes(l.id)))
      setSelectedLogIds([])
      fetchGroups()
      toast.success(targetIds.length === 1 ? 'Ball bekor qilindi' : 'Barcha tanlangan ballar bekor qilindi')
    } catch {
      toast.error('Xatolik yuz berdi')
    }
  }

  const openAddModal = async (group: any) => {
    setSelectedGroup(group)
    setSelectedIds([])
    setSearchQuery('')
    try {
      const res = await axios.get(`${API_BASE_URL}/users`, { headers: authHeader() })
      setStudents(res.data.filter((u: any) => u.role === 'STUDENT' && !u.groupId))
      setShowAddModal(true)
    } catch {
      toast.error('Yuklashda xatolik')
    }
  }

  const handleAssign = async () => {
    if (!selectedIds.length) return toast.error("O'quvchilarni tanlang")
    try {
      await axios.post(`${API_BASE_URL}/groups/${selectedGroup.id}/add-students`, { studentIds: selectedIds }, { headers: authHeader() })
      toast.success("O'quvchilar qo'shildi")
      setShowAddModal(false)
      fetchGroups()
    } catch {
      toast.error('Xatolik yuz berdi')
    }
  }

  const openMembersModal = async (group: any) => {
    setSelectedGroup(group)
    try {
      const res = await axios.get(`${API_BASE_URL}/groups/${group.id}/students`, { headers: authHeader() })
      setStudents(res.data)
      setShowMembersModal(true)
    } catch {
      toast.error("A'zolarni yuklashda xatolik")
    }
  }

  const handleRemoveFromGroup = async (studentId: number) => {
    const ok = await confirm("O'quvchini guruhdan chiqarmoqchimisiz?")
    if (!ok) return
    try {
      await axios.post(`${API_BASE_URL}/groups/remove-student`, { studentId }, { headers: authHeader() })
      setStudents(prev => prev.filter(s => s.id !== studentId))
      fetchGroups()
      toast.success("O'quvchi chiqarildi")
    } catch {
      toast.error('Xatolik yuz berdi')
    }
  }

  const totalStudents = groups.reduce((sum, g) => sum + (g._count?.students || 0), 0)

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader className="animate-spin" size={40} style={{ color: 'var(--c-accent)' }} />
        <p className="text-sm font-medium" style={{ color: 'var(--c-muted)' }}>Yuklanmoqda...</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen">
      {ConfirmUI}

      {/* ── Top Nav ── */}
      <header
        className="sticky top-0 z-50 border-b"
        style={{ background: 'rgba(8, 8, 16, 0.85)', backdropFilter: 'blur(20px)', borderColor: 'var(--c-border)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="./img/h.png" alt="img" width={28} height={28} className="sm:w-8 sm:h-8" />
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            {user && (
              <span className="text-sm font-medium" style={{ color: 'var(--c-muted)' }}>Hulkaroy</span>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-sm font-bold transition-all"
              style={{ background: 'var(--c-surface)', color: 'var(--c-muted)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-red)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)' }}
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Chiqish</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">

        {/* ── Stats row ── */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-10">
          {[
            { label: 'Guruhlar', value: groups.length, icon: Users2, color: 'var(--c-accent)' },
            { label: "O'quvchilar", value: totalStudents, icon: Users, color: 'var(--c-accent2)' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div
              key={label}
              className="rounded-2xl p-4 sm:p-5 border flex items-center gap-3 sm:gap-4"
              style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}
            >
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${color}18` }}
              >
                <Icon size={18} style={{ color }} />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black" style={{ fontFamily: 'Syne, sans-serif' }}>{value}</p>
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--c-muted)' }}>{label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {groups.map((group, i) => (
            <div
              key={group.id}
              className="card-hover rounded-3xl p-5 sm:p-6 border flex flex-col animate-fade-up"
              style={{
                background: 'var(--c-card)',
                borderColor: 'var(--c-border)',
                animationDelay: `${i * 60}ms`,
                animationFillMode: 'both',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(108,92,231,0.4)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--c-border)' }}
            >
              {/* Card top row */}
              <div className="flex justify-between items-center mb-4 sm:mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--c-surface)' }}>
                    <Users size={16} style={{ color: 'var(--c-muted)' }} />
                  </div>
                  <span className="text-sm font-bold" style={{ color: 'var(--c-muted)' }}>{group._count?.students || 0} ta</span>
                </div>
                {/* <div className="flex gap-1">
                  <button
                    onClick={() => openArchive(group)}
                    className="p-2 rounded-xl transition-all"
                    style={{ color: 'var(--c-muted)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(253, 203, 110, 0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-gold)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)' }}
                  >
                    <History size={17} />
                  </button>
                  <button
                    onClick={() => handleDeleteGroup(group.id)}
                    className="p-2 rounded-xl transition-all"
                    style={{ color: 'var(--c-muted)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(225, 112, 85, 0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-red)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)' }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div> */}
              </div>

              {/* Name + Points */}
              <div className="flex-1 flex flex-col items-center justify-center py-5 sm:py-6">
                <h3
                  className="text-base sm:text-lg font-black text-center mb-3 sm:mb-4 tracking-tight line-clamp-1"
                  style={{ fontFamily: 'Syne, sans-serif' }}
                >
                  {group.name}
                </h3>
                <div className="relative">
                  <div
                    className="absolute inset-0 blur-3xl rounded-full"
                    style={{ background: 'var(--c-accent)', opacity: 0.08 }}
                  />
                  {/* Slightly smaller on mobile so it fits single-column nicely */}
                  <span
                    className="relative text-5xl sm:text-6xl font-black tracking-tighter leading-none"
                    style={{
                      background: 'linear-gradient(180deg, #fff 30%, rgba(255,255,255,0.3) 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                    {(group.totalGroupPoints || 0) + (group.totalPoints || 0)}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="space-y-2 sm:space-y-2.5 mt-4">
                {/* +/- row */}
                <div className="flex gap-2">
                  <button
                    onClick={() => { setPointAction({ type: 'plus', target: 'group', id: group.id }); setSelectedGroup(group); setShowPointModal(true) }}
                    className="flex-1 py-3 rounded-2xl flex justify-center transition-all active:scale-95"
                    style={{ background: 'rgba(0, 184, 148, 0.1)', color: 'var(--c-green)', border: '1px solid rgba(0, 184, 148, 0.15)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--c-green)'; (e.currentTarget as HTMLElement).style.color = '#fff' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(0, 184, 148, 0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-green)' }}
                  >
                    <Plus size={20} />
                  </button>
                  <button
                    onClick={() => { setPointAction({ type: 'minus', target: 'group', id: group.id }); setSelectedGroup(group); setShowPointModal(true) }}
                    className="flex-1 py-3 rounded-2xl flex justify-center transition-all active:scale-95"
                    style={{ background: 'rgba(225, 112, 85, 0.1)', color: 'var(--c-red)', border: '1px solid rgba(225, 112, 85, 0.15)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--c-red)'; (e.currentTarget as HTMLElement).style.color = '#fff' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(225, 112, 85, 0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-red)' }}
                  >
                    <Minus size={20} />
                  </button>
                </div>

                {/* Assign / Members row */}
                <div className="flex gap-2">
                  <button
                    onClick={() => openAddModal(group)}
                    className="flex-[2] py-3 rounded-2xl text-xs font-black tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95"
                    style={{ background: 'var(--c-surface)', color: 'var(--c-muted)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--c-accent)'; (e.currentTarget as HTMLElement).style.color = '#fff' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'var(--c-surface)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)' }}
                  >
                    <UserPlus size={14} /> Biriktirish
                  </button>
                  <button
                    onClick={() => openMembersModal(group)}
                    className="flex-1 py-3 rounded-2xl flex justify-center items-center transition-all active:scale-95"
                    style={{ background: 'var(--c-surface)', color: 'var(--c-muted)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-accent2)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)' }}
                  >
                    <UserCheck size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {showPointModal && (
        <div
          className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}
        >
          <div
            className="w-full sm:max-w-xs rounded-t-[2.5rem] sm:rounded-[2.5rem] p-8 border-t sm:border animate-scale-in"
            style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}
          >
            <p
              className="text-center text-xs font-black uppercase tracking-widest mb-4"
              style={{ color: pointAction.type === 'plus' ? 'var(--c-green)' : 'var(--c-red)' }}
            >
              {pointAction.type === 'plus' ? "+ Ball qo'shish" : '— Ball ayirish'}
            </p>
            <input
              autoFocus
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={pointValue}
              onChange={e => setPointValue(e.target.value)}
              className="w-full bg-transparent text-center text-7xl sm:text-8xl font-black outline-none mb-4 placeholder:opacity-10"
              style={{ fontFamily: 'Syne, sans-serif', color: 'var(--c-text)' }}
            />
            <input
              type="text"
              placeholder="Izoh (ixtiyoriy)"
              value={pointDesc}
              onChange={e => setPointDesc(e.target.value)}
              className="w-full rounded-2xl px-4 py-3 text-sm outline-none mb-4 border"
              style={{ background: 'var(--c-surface)', borderColor: 'var(--c-border)', color: 'var(--c-text)' }}
            />
            {/* Limit info — faqat student uchun */}
            {pointAction.target === 'student' && (
              <div
                className="flex items-center justify-between rounded-2xl px-4 py-2.5 mb-4 text-xs font-bold"
                style={{ background: 'rgba(108,92,231,0.08)', border: '1px solid rgba(108,92,231,0.15)', color: 'var(--c-muted)' }}
              >
                <span>Kunlik limit</span>
                <span style={{ color: 'var(--c-accent)' }}>Max {DAILY_MAX_TIMES} marta · Max {DAILY_MAX_POINTS} ball</span>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setShowPointModal(false); setPointValue(''); setPointDesc('') }}
                className="flex-1 py-3.5 rounded-2xl font-bold text-sm transition-all"
                style={{ background: 'var(--c-surface)', color: 'var(--c-muted)' }}
                disabled={limitLoading}
              >
                Bekor
              </button>
              <button
                onClick={handlePointSubmit}
                disabled={limitLoading}
                className="flex-[2] py-3.5 rounded-2xl font-black uppercase tracking-widest text-sm text-white transition-all active:scale-95 flex items-center justify-center gap-2"
                style={{
                  background: pointAction.type === 'plus'
                    ? 'linear-gradient(135deg, #00b894, #00cec9)'
                    : 'linear-gradient(135deg, #e17055, #d63031)',
                  boxShadow: pointAction.type === 'plus'
                    ? '0 4px 20px rgba(0,184,148,0.3)'
                    : '0 4px 20px rgba(225,112,85,0.3)',
                  opacity: limitLoading ? 0.7 : 1,
                }}
              >
                {limitLoading && <Loader2 size={16} className="animate-spin" />}
                {limitLoading ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
              </button>
            </div>
            <div className="h-safe-area-bottom sm:hidden" style={{ height: 'env(safe-area-inset-bottom)' }} />
          </div>
        </div>
      )}

      {showAddModal && (
        <div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border-t sm:border flex flex-col animate-scale-in"
            style={{
              background: 'var(--c-card)',
              borderColor: 'var(--c-border)',
              /* Full-screen on mobile, max 85vh on desktop */
              maxHeight: '92dvh',
            }}
          >
            {/* Header */}
            <div className="p-5 sm:p-7 border-b flex justify-between items-center" style={{ borderColor: 'var(--c-border)' }}>
              {/* Drag handle for mobile */}
              <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full sm:hidden" style={{ background: 'var(--c-border)' }} />
              <div>
                <h2 className="text-base sm:text-lg font-black" style={{ fontFamily: 'Syne, sans-serif' }}>O'quvchi biriktirish</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--c-muted)' }}>{selectedGroup?.name} guruhiga</p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl transition-all"
                style={{ color: 'var(--c-muted)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--c-surface)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Search */}
            <div className="p-3 sm:p-4 border-b" style={{ borderColor: 'var(--c-border)' }}>
              <div className="relative">
                <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: 'var(--c-muted)' }} />
                <input
                  type="text"
                  placeholder="Ism bo'yicha qidirish..."
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full rounded-2xl py-3 pl-10 pr-4 text-sm outline-none border"
                  style={{ background: 'var(--c-surface)', borderColor: 'var(--c-border)', color: 'var(--c-text)' }}
                />
              </div>
            </div>

            {/* Student list */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 custom-scrollbar">
              {students
                .filter(s => `${s.name} ${s.surname}`.toLowerCase().includes(searchQuery.toLowerCase()))
                .map(s => (
                  <div
                    key={s.id}
                    onClick={() => setSelectedIds(prev => prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id])}
                    className="p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between active:scale-[0.98]"
                    style={{
                      background: selectedIds.includes(s.id) ? 'rgba(108,92,231,0.08)' : 'var(--c-surface)',
                      borderColor: selectedIds.includes(s.id) ? 'var(--c-accent)' : 'var(--c-border)',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm"
                        style={{
                          background: selectedIds.includes(s.id) ? 'var(--c-accent)' : 'var(--c-card)',
                          color: selectedIds.includes(s.id) ? '#fff' : 'var(--c-muted)',
                        }}
                      >
                        {s.name[0]}
                      </div>
                      <span className="font-bold text-sm">{s.name} {s.surname}</span>
                    </div>
                    {selectedIds.includes(s.id) && <CheckCircle2 size={18} style={{ color: 'var(--c-accent)' }} />}
                  </div>
                ))}
              {students.length === 0 && (
                <div className="text-center py-12">
                  <Users size={36} className="mx-auto mb-3" style={{ color: 'var(--c-border)' }} />
                  <p className="text-sm" style={{ color: 'var(--c-muted)' }}>Bo'sh o'quvchilar yo'q</p>
                </div>
              )}
            </div>

            {/* Footer CTA */}
            <div className="p-4 sm:p-6 border-t" style={{ borderColor: 'var(--c-border)' }}>
              <button
                onClick={handleAssign}
                disabled={!selectedIds.length}
                className="w-full py-4 rounded-2xl font-black uppercase tracking-wider text-sm text-white transition-all active:scale-[0.98]"
                style={{
                  background: selectedIds.length ? 'linear-gradient(135deg, var(--c-accent), #8b5cf6)' : 'var(--c-border)',
                  boxShadow: selectedIds.length ? '0 4px 20px rgba(108,92,231,0.3)' : 'none',
                  cursor: selectedIds.length ? 'pointer' : 'not-allowed',
                }}
              >
                Qo'shish ({selectedIds.length})
              </button>
              <div style={{ height: 'env(safe-area-inset-bottom)' }} />
            </div>
          </div>
        </div>
      )}

      {showMembersModal && (
        <div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border-t sm:border flex flex-col animate-scale-in"
            style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)', maxHeight: '88dvh' }}
          >
            {/* Header */}
            <div className="p-5 sm:p-7 border-b flex justify-between items-center" style={{ borderColor: 'var(--c-border)' }}>
              <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full sm:hidden" style={{ background: 'var(--c-border)' }} />
              <div>
                <h2 className="text-base sm:text-lg font-black" style={{ fontFamily: 'Syne, sans-serif' }}>{selectedGroup?.name}</h2>
                <p className="text-[10px] sm:text-xs font-black uppercase tracking-widest mt-1" style={{ color: 'var(--c-muted)' }}>
                  Guruh a'zolari
                </p>
              </div>
              <button onClick={() => setShowMembersModal(false)} className="p-2 rounded-xl transition-all" style={{ color: 'var(--c-muted)' }}>
                <X size={20} />
              </button>
            </div>

            {/* Members list */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 custom-scrollbar">
              {students.map(s => (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border"
                  style={{ background: 'var(--c-surface)', borderColor: 'var(--c-border)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex-shrink-0 flex items-center justify-center font-black text-sm"
                      style={{ background: 'rgba(108,92,231,0.15)', color: 'var(--c-accent)' }}
                    >
                      {s.name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{s.name} {s.surname}</p>
                      <p className="text-xs font-bold mt-0.5" style={{ color: 'var(--c-accent2)' }}>{s.totalPoints || 0} ball</p>
                    </div>
                  </div>
                  {/* Action buttons — compact on mobile */}
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0 ml-2">
                    <button
                      onClick={() => { setPointAction({ type: 'plus', target: 'student', id: s.id }); setShowPointModal(true) }}
                      className="p-2 rounded-xl transition-all active:scale-95"
                      style={{ background: 'rgba(0,184,148,0.1)', color: 'var(--c-green)' }}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      onClick={() => { setPointAction({ type: 'minus', target: 'student', id: s.id }); setShowPointModal(true) }}
                      className="p-2 rounded-xl transition-all active:scale-95"
                      style={{ background: 'rgba(225,112,85,0.1)', color: 'var(--c-red)' }}
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      onClick={() => handleRemoveFromGroup(s.id)}
                      className="p-2 rounded-xl transition-all ml-0.5 active:scale-95"
                      style={{ color: 'var(--c-border)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-red)' }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--c-border)' }}
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>
              ))}
              {!students.length && (
                <div className="text-center py-12">
                  <Users size={36} className="mx-auto mb-3" style={{ color: 'var(--c-border)' }} />
                  <p className="text-sm" style={{ color: 'var(--c-muted)' }}>Guruh bo'sh</p>
                </div>
              )}
            </div>
            <div style={{ height: 'env(safe-area-inset-bottom)' }} />
          </div>
        </div>
      )}

      {showArchiveModal && (
        <div
          className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4"
          style={{ background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(16px)' }}
        >
          <div
            className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border-t sm:border flex flex-col animate-scale-in"
            style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)', maxHeight: '92dvh' }}
          >
            {/* Header */}
            <div className="p-5 sm:p-7 border-b" style={{ borderColor: 'var(--c-border)' }}>
              {/* Drag handle */}
              <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full sm:hidden" style={{ background: 'var(--c-border)' }} />

              {/* Top row: icon+title + close */}
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(253,203,110,0.1)', color: 'var(--c-gold)' }}
                  >
                    <History size={18} />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-black" style={{ fontFamily: 'Syne, sans-serif' }}>{selectedGroup?.name}</h2>
                    <p className="text-[10px] font-black uppercase tracking-widest mt-0.5" style={{ color: 'var(--c-muted)' }}>Ballar tarixi</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {selectedLogIds.length > 0 && (
                    <button
                      onClick={() => cancelPointLogs(selectedLogIds)}
                      className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider text-white transition-all active:scale-95"
                      style={{ background: 'var(--c-red)', boxShadow: '0 4px 16px rgba(225,112,85,0.3)' }}
                    >
                      <Trash2 size={12} />
                      <span className="hidden sm:inline">O'chirish</span> ({selectedLogIds.length})
                    </button>
                  )}
                  <button
                    onClick={() => { setShowArchiveModal(false); setSelectedLogIds([]) }}
                    className="p-2 rounded-xl transition-all"
                    style={{ color: 'var(--c-muted)' }}
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
            </div>

            {/* Select all bar */}
            {!logsLoading && logs.length > 0 && (
              <div
                className="px-5 sm:px-7 py-3 border-b flex items-center gap-3"
                style={{ borderColor: 'rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.02)' }}
              >
                <div
                  onClick={() => setSelectedLogIds(selectedLogIds.length === logs.length ? [] : logs.map(l => l.id))}
                  className="w-5 h-5 rounded-md border-2 flex items-center justify-center cursor-pointer transition-all"
                  style={{
                    background: selectedLogIds.length === logs.length ? 'var(--c-gold)' : 'transparent',
                    borderColor: selectedLogIds.length === logs.length ? 'var(--c-gold)' : 'var(--c-border)',
                  }}
                >
                  {selectedLogIds.length === logs.length && <Check size={12} strokeWidth={4} style={{ color: '#000' }} />}
                </div>
                <span className="text-xs font-black uppercase tracking-widest" style={{ color: 'var(--c-muted)' }}>Barchasini tanlash</span>
              </div>
            )}

            {/* Log list */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 custom-scrollbar">
              {logsLoading ? (
                <div className="flex justify-center py-20">
                  <Loader2 size={36} className="animate-spin" style={{ color: 'var(--c-gold)' }} />
                </div>
              ) : logs.length === 0 ? (
                <div className="text-center py-20">
                  <History size={40} className="mx-auto mb-4" style={{ color: 'var(--c-border)' }} />
                  <p className="text-sm font-medium italic" style={{ color: 'var(--c-muted)' }}>Hozircha tarix bo'sh</p>
                </div>
              ) : (
                logs.map(log => (
                  <div
                    key={log.id}
                    onClick={() => setSelectedLogIds(prev => prev.includes(log.id) ? prev.filter(i => i !== log.id) : [...prev, log.id])}
                    className="rounded-2xl p-3 sm:p-4 border flex items-center justify-between cursor-pointer transition-all active:scale-[0.99]"
                    style={{
                      background: selectedLogIds.includes(log.id) ? 'rgba(253,203,110,0.05)' : 'var(--c-surface)',
                      borderColor: selectedLogIds.includes(log.id) ? 'rgba(253,203,110,0.3)' : 'var(--c-border)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Checkbox */}
                      <div
                        className="w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all"
                        style={{
                          background: selectedLogIds.includes(log.id) ? 'var(--c-gold)' : 'transparent',
                          borderColor: selectedLogIds.includes(log.id) ? 'var(--c-gold)' : 'var(--c-border)',
                        }}
                      >
                        {selectedLogIds.includes(log.id) && <Check size={11} strokeWidth={4} style={{ color: '#000' }} />}
                      </div>

                      {/* Points badge — smaller on mobile */}
                      <div
                        className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center font-black text-xs sm:text-sm flex-shrink-0"
                        style={{
                          background: log.points > 0 ? 'rgba(0,184,148,0.1)' : 'rgba(225,112,85,0.1)',
                          color: log.points > 0 ? 'var(--c-green)' : 'var(--c-red)',
                        }}
                      >
                        {log.points > 0 ? `+${log.points}` : log.points}
                      </div>

                      {/* Info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-xs sm:text-sm truncate" style={{ color: 'var(--c-accent2)' }}>
                            {log.student ? `${log.student.name} ${log.student.surname}` : 'Guruhga'}
                          </span>
                          {log.teacher && (
                            <>
                              <span style={{ color: 'var(--c-border)' }}>/</span>
                              <span className="text-xs font-medium truncate hidden sm:inline" style={{ color: 'var(--c-muted)' }}>
                                {log.teacher.name} {log.teacher.surname}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] mt-0.5 italic line-clamp-1" style={{ color: 'var(--c-muted)' }}>"{log.description}"</p>
                        <div className="flex items-center gap-1 mt-1" style={{ color: 'var(--c-border)' }}>
                          <Calendar size={9} />
                          <span className="text-[10px] font-bold">{new Date(log.createdAt).toLocaleString('uz-UZ')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Delete button */}
                    <button
                      onClick={e => { e.stopPropagation(); cancelPointLogs(log.id) }}
                      className="p-2 rounded-xl transition-all flex-shrink-0 ml-2 active:scale-95"
                      style={{ color: 'var(--c-border)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(225,112,85,0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-red)' }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--c-border)' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div style={{ height: 'env(safe-area-inset-bottom)' }} />
          </div>
        </div>
      )}
    </div>
  )
}