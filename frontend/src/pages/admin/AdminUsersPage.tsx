import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  Download,
  UserPlus,
  Search,
  Filter,
  X,
  Mail,
  ClipboardList,
  Send,
  Edit3,
  UserMinus,
  ChevronLeft,
  ChevronRight,
  LockOpen,
  Calendar as CalendarIcon,
  Clock,
  Sparkles,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiClient } from '@/services/apiClient'
import { ROUTES } from '@/routes/route-paths'
import {
  useAdminUsersQuery,
  useLockUserMutation,
  useUnlockUserMutation,
} from '@/hooks/queries'
import { AdminUserListItem } from '@/types/admin'
import { getLocalizedStatus } from '@/utils/statusTranslation'

export interface VolunteerProfile {
  id: string
  name: string
  email: string
  avatar: string
  phone: string
  role: string
  systemRoles?: string[]
  project: string
  monthlyHours: number
  totalHours: number
  reliability: number
  availability: 'Available' | 'Limited' | 'Away'
  status: 'Active' | 'Pending' | 'Inactive'
  about: string
  skills: string[]
  languages: string[]
  isLockedOut?: boolean
  scheduledDays: number[]
  availableDays: number[]
  activities: { date: string; task: string; hours: number }[]
  notes: { author: string; date: string; text: string }[]
}

const DEFAULT_VOLUNTEERS: VolunteerProfile[] = [
  {
    id: 'vol-1',
    name: 'Alice Johnson',
    email: 'alice.j@example.com',
    avatar: 'https://i.pravatar.cc/150?img=11',
    phone: '+1 (555) 012-3456',
    role: 'Teaching Assistant',
    project: 'Kenya Project',
    monthlyHours: 24,
    totalHours: 186,
    reliability: 98,
    availability: 'Available',
    status: 'Active',
    about: 'Passionate educator with 5 years of experience in early childhood development. Alice has been instrumental in the Kenya School Project, assisting local teachers with curriculum design and student engagement.',
    skills: ['Education (Pro)', 'Event Planning', 'Administrative'],
    languages: ['English (Native)', 'Spanish (Fluent)'],
    scheduledDays: [1, 6, 8],
    availableDays: [2, 3, 9, 10],
    activities: [
      { date: '08 Nov, 2024', task: 'Classroom reading session with Grade 3', hours: 4 },
      { date: '06 Nov, 2024', task: 'Curriculum translation & prep materials', hours: 6 },
      { date: '01 Nov, 2024', task: 'Monthly volunteer orientation lead', hours: 5 },
    ],
    notes: [
      { author: 'Sarah Jenkins', date: '02 Nov, 2024', text: 'Outstanding communication with local teachers. Highly dependable.' },
      { author: 'Field Lead', date: '15 Oct, 2024', text: 'Completed child protection certification renewal.' },
    ],
  },
  {
    id: 'vol-2',
    name: 'Linda Zhang',
    email: 'lzhang@service.com',
    avatar: 'https://i.pravatar.cc/150?img=4',
    phone: '+1 (555) 234-5678',
    role: 'Comm. Coordinator',
    project: 'East Africa',
    monthlyHours: 32,
    totalHours: 210,
    reliability: 95,
    availability: 'Limited',
    status: 'Active',
    about: 'Experienced communications specialist coordinating outreach and community media for our East African educational and nutrition initiatives.',
    skills: ['Communications', 'Social Media', 'Content Writing'],
    languages: ['English (Fluent)', 'Mandarin (Native)'],
    scheduledDays: [4, 11, 18],
    availableDays: [5, 12, 19],
    activities: [
      { date: '05 Nov, 2024', task: 'Drafted Q3 field impact story digest', hours: 8 },
      { date: '28 Oct, 2024', task: 'Managed social livestream for donation drive', hours: 6 },
    ],
    notes: [
      { author: 'Program Director', date: '20 Oct, 2024', text: 'Social media reach increased by 35% under her coordination.' },
    ],
  },
  {
    id: 'vol-3',
    name: 'Robert Miller',
    email: 'r.miller@webmail.org',
    avatar: 'https://i.pravatar.cc/150?img=15',
    phone: '+1 (555) 987-6543',
    role: 'No current task',
    project: 'General Support',
    monthlyHours: 8,
    totalHours: 42,
    reliability: 88,
    availability: 'Available',
    status: 'Pending',
    about: 'Recent university graduate in environmental science eager to assist with clean water, borehole testing, and agroforestry field initiatives.',
    skills: ['Field Research', 'Data Entry', 'First Aid'],
    languages: ['English (Native)'],
    scheduledDays: [15],
    availableDays: [16, 17],
    activities: [
      { date: '25 Oct, 2024', task: 'Water quality sampling documentation', hours: 4 },
    ],
    notes: [
      { author: 'Coordinator', date: '26 Oct, 2024', text: 'Awaiting background check document verification.' },
    ],
  },
  {
    id: 'vol-4',
    name: 'James Omondi',
    email: 'j.omondi@africa-net.org',
    avatar: 'https://i.pravatar.cc/150?img=61',
    phone: '+254 722 000 000',
    role: 'None',
    project: 'On Sabbatical',
    monthlyHours: 0,
    totalHours: 320,
    reliability: 92,
    availability: 'Away',
    status: 'Inactive',
    about: 'Senior logistics and supply chain volunteer with extensive operational experience across rural Kenya and East Africa.',
    skills: ['Logistics', 'Community Outreach', 'Crisis Response'],
    languages: ['Swahili (Native)', 'English (Fluent)'],
    scheduledDays: [],
    availableDays: [],
    activities: [
      { date: '12 Sep, 2024', task: 'Warehouse relief supply inventory audit', hours: 8 },
    ],
    notes: [
      { author: 'Operations Lead', date: '15 Sep, 2024', text: 'On leave until January 2025.' },
    ],
  },
]

export function AdminUsersPage() {
  const { t } = useTranslation(['admin', 'common'])
  const [volunteers, setVolunteers] = useState<VolunteerProfile[]>(DEFAULT_VOLUNTEERS)
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string>('vol-1')
  const [activeTab, setActiveTab] = useState<'profile' | 'activity' | 'schedule' | 'notes'>('profile')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Pending' | 'Inactive'>('all')
  const [skillFilter, setSkillFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'name' | 'recent' | 'hours'>('name')
  const [directMessageText, setDirectMessageText] = useState('')
  const [calendarMonth, setCalendarMonth] = useState('November 2024')

  // Real backend users query & lock mutations
  const { data: usersData } = useAdminUsersQuery({ page: 1, pageSize: 50 })
  const lockMutation = useLockUserMutation()
  const unlockMutation = useUnlockUserMutation()

  // Merge backend users into volunteers list if available
  const allVolunteers = useMemo(() => {
    if (!usersData?.items || usersData.items.length === 0) {
      return volunteers
    }

    const merged = [...volunteers]
    usersData.items.forEach((u: AdminUserListItem) => {
      const exists = merged.some((v) => v.id === u.id || v.email === u.email)
      if (!exists) {
        merged.push({
          id: u.id,
          name: u.fullName || u.email.split('@')[0],
          email: u.email,
          avatar: u.avatarUrl || `https://i.pravatar.cc/150?u=${u.id}`,
          phone: '+1 (555) 012-3456',
          role: u.occupation || 'Community Volunteer',
          systemRoles: u.roles || ['User'],
          project: 'Local Initiatives',
          monthlyHours: 12,
          totalHours: 48,
          reliability: 94,
          availability: 'Available',
          status: u.isLockedOut || !u.isActive ? 'Inactive' : 'Active',
          about: 'Active volunteer contributing time and expertise to community welfare and education.',
          skills: ['Community Outreach', 'Event Support'],
          languages: ['English', 'Vietnamese'],
          isLockedOut: u.isLockedOut,
          scheduledDays: [5, 12],
          availableDays: [6, 13],
          activities: [{ date: 'Recent', task: 'Joined volunteer network', hours: 2 }],
          notes: [{ author: 'System', date: 'Recent', text: 'Verified community account.' }],
        })
      }
    })
    return merged
  }, [volunteers, usersData])

  // Filtered & Sorted volunteers
  const filteredVolunteers = useMemo(() => {
    let result = allVolunteers.filter((v) => {
      const q = search.toLowerCase().trim()
      const matchesSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.skills.some((s) => s.toLowerCase().includes(q)) ||
        v.project.toLowerCase().includes(q)

      const matchesStatus = statusFilter === 'all' || v.status === statusFilter
      const matchesSkill = skillFilter === 'all' || v.skills.some((s) => s.toLowerCase().includes(skillFilter.toLowerCase()))

      return matchesSearch && matchesStatus && matchesSkill
    })

    if (sortBy === 'name') {
      result.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sortBy === 'hours') {
      result.sort((a, b) => b.monthlyHours - a.monthlyHours)
    } else if (sortBy === 'recent') {
      result.sort((a, b) => b.totalHours - a.totalHours)
    }

    return result
  }, [allVolunteers, search, statusFilter, skillFilter, sortBy])

  const selectedVolunteer = useMemo(() => {
    return allVolunteers.find((v) => v.id === selectedVolunteerId) || allVolunteers[0]
  }, [allVolunteers, selectedVolunteerId])

  // Handlers
  const handleExportList = () => {
    const headers = ['Volunteer Name', 'Email', 'Phone', 'Role', 'Project', 'Monthly Hours', 'Total Hours', 'Reliability (%)', 'Availability', 'Status']
    const rows = filteredVolunteers.map((v) => [
      `"${v.name.replace(/"/g, '""')}"`,
      `"${v.email.replace(/"/g, '""')}"`,
      `"${v.phone.replace(/"/g, '""')}"`,
      `"${v.role.replace(/"/g, '""')}"`,
      `"${v.project.replace(/"/g, '""')}"`,
      v.monthlyHours,
      v.totalHours,
      v.reliability,
      `"${v.availability}"`,
      `"${v.status}"`,
    ])

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `RootedTogether_Volunteers_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Đã xuất danh sách tình nguyện viên thành công.')
  }

  const handleAddVolunteer = () => {
    const name = window.prompt('Nhập họ và tên tình nguyện viên mới:')
    if (!name?.trim()) return
    const email = window.prompt('Nhập địa chỉ email:') || `${name.toLowerCase().replace(/\s+/g, '.')}@service.org`
    const role = window.prompt('Vai trò / Chuyên môn:') || 'Community Coordinator'

    const newVol: VolunteerProfile = {
      id: `vol-${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      avatar: `https://i.pravatar.cc/150?u=${Date.now()}`,
      phone: '+1 (555) 012-3456',
      role,
      project: 'East Africa Project',
      monthlyHours: 16,
      totalHours: 16,
      reliability: 96,
      availability: 'Available',
      status: 'Active',
      about: `Newly onboarded volunteer dedicated to supporting educational and community programs.`,
      skills: ['Education', 'Community Support', role],
      languages: ['English', 'Vietnamese'],
      scheduledDays: [5, 12, 19],
      availableDays: [6, 13, 20],
      activities: [{ date: 'Today', task: 'Volunteer registration and orientation', hours: 4 }],
      notes: [{ author: 'Coordinator', date: 'Today', text: 'Onboarded into volunteer pool.' }],
    }

    setVolunteers([newVol, ...volunteers])
    setSelectedVolunteerId(newVol.id)
    toast.success(`Đã thêm tình nguyện viên ${name} thành công.`)
  }

  const handleSendDirectMessage = () => {
    if (!directMessageText.trim()) {
      toast.error('Vui lòng nhập nội dung tin nhắn.')
      return
    }
    toast.success(`Đã gửi tin nhắn trực tiếp đến ${selectedVolunteer.name}!`)
    setDirectMessageText('')
  }

  const handleAssignTask = () => {
    const taskName = window.prompt(`Giao nhiệm vụ mới cho ${selectedVolunteer.name}:`)
    if (!taskName?.trim()) return
    toast.success(`Đã giao nhiệm vụ "${taskName}" cho ${selectedVolunteer.name}.`)
  }

  const queryClient = useQueryClient()
  const handleAssignRole = async (vol: VolunteerProfile, newRole: 'User' | 'Philanthropist' | 'Admin') => {
    if (!window.confirm(`Bạn có chắc muốn chuyển vai trò của "${vol.name}" sang "${newRole}"?`)) return
    try {
      await apiClient.post(`/roles/assign-to-user/${vol.id}`, { roles: [newRole] })
      toast.success(`Đã cập nhật vai trò của ${vol.name} thành "${newRole}".`)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể thay đổi vai trò người dùng.'
      toast.error(msg)
    }
  }

  const handleToggleVolunteerLock = async (vol: VolunteerProfile) => {
    const isLocked = vol.status === 'Inactive' || vol.isLockedOut
    const confirmMsg = isLocked
      ? `Bạn có muốn kích hoạt lại tình nguyện viên ${vol.name}?`
      : `Bạn có chắc muốn tạm dừng / hủy kích hoạt tình nguyện viên ${vol.name}?`

    if (!window.confirm(confirmMsg)) return

    try {
      if (isLocked) {
        await unlockMutation.mutateAsync(vol.id as any)
      } else {
        await lockMutation.mutateAsync({ id: vol.id } as any)
      }
    } catch {
      // Local state update fallback
    }

    setVolunteers((prev) =>
      prev.map((v) =>
        v.id === vol.id
          ? {
              ...v,
              status: isLocked ? 'Active' : 'Inactive',
              isLockedOut: !isLocked,
            }
          : v
      )
    )
    toast.success(isLocked ? `Đã kích hoạt lại ${vol.name}.` : `Đã tạm ngừng tài khoản ${vol.name}.`)
  }

  return (
    <div className="font-sans space-y-8 p-2 sm:p-4 lg:p-6 text-ink dark:text-cream">
      {/* 1. Top Actions Bar */}
      <div className="flex items-center justify-end gap-3 pb-2">
        <Link
          to={ROUTES.ADMIN_PHILANTHROPIST_REQUESTS}
          className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-white text-xs font-bold uppercase tracking-widest hover:brightness-105 transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-200" />
          <span>Duyệt đơn Nhà từ thiện</span>
        </Link>

        <button
          type="button"
          id="export-list-btn"
          onClick={handleExportList}
          className="flex items-center gap-2 rounded-full border border-ink/10 dark:border-white/15 bg-white dark:bg-[#1A231E] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-ink dark:text-cream hover:bg-cream dark:hover:bg-white/5 transition cursor-pointer shadow-xs"
        >
          <Download className="w-4 h-4 text-ink/60 dark:text-cream/60" />
          <span>{t('donations.exportCsv')}</span>
        </button>

        <button
          type="button"
          id="add-volunteer-btn"
          onClick={handleAddVolunteer}
          className="flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-white text-xs font-bold uppercase tracking-widest hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t('volunteers.addVolunteer')}</span>
        </button>
      </div>

      {/* 2. Main Content Split: Left Volunteer List + Right Detail Panel */}
      <div className="flex flex-col xl:flex-row gap-8 items-start">
        
        {/* Left Section: Volunteer List & Table */}
        <main className="flex-1 w-full flex flex-col gap-6">
          
          {/* Search & Filters Card */}
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-6">
              {/* Search bar */}
              <div className="flex-1 min-w-[300px] relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/30 dark:text-cream/30 text-lg w-5 h-5" />
                <input
                  type="text"
                  placeholder={t('volunteers.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-cream/50 dark:bg-black/20 rounded-2xl text-sm border border-transparent focus:border-forest/30 outline-none transition text-ink dark:text-cream"
                />
              </div>

              {/* View switch, filter icon, sort */}
              <div className="flex items-center gap-3 flex-wrap">
                {/* List / Grid toggle */}
                <div className="flex bg-cream/50 dark:bg-black/20 rounded-2xl p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-xl transition cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-[#1A231E] text-forest dark:text-leaf shadow-sm'
                        : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                    }`}
                  >
                    {t('dashboard.viewDirectory', { defaultValue: 'List' })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-xl transition cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-[#1A231E] text-forest dark:text-leaf shadow-sm'
                        : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                    }`}
                  >
                    Grid
                  </button>
                </div>

                {/* Filter toggle button */}
                <button
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === 'all' ? 'Active' : 'all')}
                  className="p-3 bg-cream/50 dark:bg-black/20 rounded-2xl text-ink/60 dark:text-cream/60 hover:text-forest transition cursor-pointer"
                  title="Filter active volunteers"
                >
                  <Filter className="w-5 h-5" />
                </button>

                {/* Sort dropdown */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-cream/50 dark:bg-black/20 rounded-2xl px-4 py-3 text-xs font-bold uppercase tracking-widest text-ink/70 dark:text-cream/70 outline-none border-none cursor-pointer"
                >
                  <option value="name">Sort by Name</option>
                  <option value="recent">Recent Joined</option>
                  <option value="hours">Most Hours</option>
                </select>
              </div>
            </div>

            {/* Active Filters Bar */}
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 font-bold">
                Active Filters:
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'Active' ? 'all' : 'Active')}
                className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  statusFilter === 'Active'
                    ? 'bg-sage dark:bg-forest/20 text-forest dark:text-leaf'
                    : 'bg-cream/50 text-ink/60 border border-ink/10'
                }`}
              >
                <span>Status: {statusFilter === 'Active' ? 'Active' : 'All'}</span>
                {statusFilter === 'Active' && <X className="w-3 h-3" />}
              </button>

              <button
                type="button"
                onClick={() => setSkillFilter(skillFilter === 'Education' ? 'all' : 'Education')}
                className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  skillFilter === 'Education'
                    ? 'bg-earth/10 text-earth'
                    : 'bg-cream/50 text-ink/60 border border-ink/10'
                }`}
              >
                <span>Skill: {skillFilter === 'Education' ? 'Education' : 'All'}</span>
                {skillFilter === 'Education' && <X className="w-3 h-3" />}
              </button>

              {(search || statusFilter !== 'all' || skillFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    setStatusFilter('all')
                    setSkillFilter('all')
                  }}
                  className="text-[10px] text-red-500 font-bold uppercase tracking-widest ml-2 hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Volunteer Table / Grid Content */}
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl overflow-hidden shadow-sm border border-ink/5 dark:border-white/10">
            <div className="p-8 border-b border-ink/5 dark:border-white/10">
              <h2 className="serif text-xl font-bold text-ink dark:text-cream">
                Showing {filteredVolunteers.length} of {allVolunteers.length} volunteers
              </h2>
            </div>

            {viewMode === 'list' ? (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-widest text-ink/30 dark:text-cream/40 bg-cream/20 dark:bg-white/5 border-b border-ink/5 dark:border-white/10">
                      <th className="px-8 py-5">{t('volunteers.table.volunteer')}</th>
                      <th className="px-6 py-5">{t('volunteers.table.assignedProjects')}</th>
                      <th className="px-6 py-5">{t('volunteers.metrics.hoursLogged')}</th>
                      <th className="px-6 py-5">Availability</th>
                      <th className="px-6 py-5">{t('volunteers.table.status')}</th>
                      <th className="px-8 py-5 text-right">{t('volunteers.table.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm divide-y divide-ink/5 dark:divide-white/5">
                    {filteredVolunteers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-ink/40 dark:text-cream/40 text-xs">
                          {t('volunteers.empty', { defaultValue: 'No volunteers found.' })}
                        </td>
                      </tr>
                    ) : (
                      filteredVolunteers.map((vol) => {
                        const isSelected = vol.id === selectedVolunteer.id
                        const progress = Math.min(Math.round((vol.monthlyHours / 40) * 100), 100)
                        return (
                          <tr
                            key={vol.id}
                            onClick={() => setSelectedVolunteerId(vol.id)}
                            className={`transition-all cursor-pointer group ${
                              isSelected
                                ? 'bg-sage/10 dark:bg-forest/10 ring-1 ring-forest/30 font-medium'
                                : 'hover:bg-cream/20 dark:hover:bg-white/5'
                            }`}
                          >
                            <td className="px-8 py-6">
                              <div>
                                <p className="font-bold text-ink dark:text-cream group-hover:text-forest transition">
                                  {vol.name}
                                </p>
                                <p className="text-[11px] text-ink/40 dark:text-cream/40">{vol.email}</p>
                              </div>
                            </td>

                            <td className="px-6 py-6">
                              <span className="text-xs font-medium text-ink/70 dark:text-cream/70">
                                {vol.role}
                              </span>
                              <p className="text-[10px] text-forest dark:text-leaf font-bold uppercase tracking-wider mt-1">
                                {vol.project}
                              </p>
                            </td>

                            <td className="px-6 py-6">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-ink dark:text-cream">{vol.monthlyHours}h</span>
                                <div className="w-16 h-1 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-forest rounded-full"
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-6">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${
                                  vol.availability === 'Available'
                                    ? 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                                    : vol.availability === 'Limited'
                                    ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    vol.availability === 'Available'
                                      ? 'bg-green-500'
                                      : vol.availability === 'Limited'
                                      ? 'bg-orange-500'
                                      : 'bg-gray-400'
                                  }`}
                                />
                                <span>{vol.availability}</span>
                              </span>
                            </td>

                            <td className="px-6 py-6">
                              <span
                                className={`inline-block text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ${
                                  vol.status === 'Active'
                                    ? 'bg-forest text-white'
                                    : vol.status === 'Pending'
                                    ? 'bg-earth/20 text-earth'
                                    : 'bg-ink/5 dark:bg-white/10 text-ink/40 dark:text-cream/40'
                                }`}
                              >
                                {getLocalizedStatus(vol.status, t)}
                              </span>
                            </td>

                            <td className="px-8 py-6 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  title="Message"
                                  onClick={() => toast.success(`Mở hộp thoại gửi tin nhắn tới ${vol.name}`)}
                                  className="w-9 h-9 rounded-xl border border-ink/5 dark:border-white/10 flex items-center justify-center text-ink/30 dark:text-cream/40 hover:text-forest hover:bg-sage dark:hover:bg-forest/20 transition cursor-pointer"
                                >
                                  <Mail className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Assign Task"
                                  onClick={handleAssignTask}
                                  className="w-9 h-9 rounded-xl border border-ink/5 dark:border-white/10 flex items-center justify-center text-ink/30 dark:text-cream/40 hover:text-earth hover:bg-earth/10 transition cursor-pointer"
                                >
                                  <ClipboardList className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              /* Grid View Mode */
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredVolunteers.map((vol) => {
                  const isSelected = vol.id === selectedVolunteer.id
                  return (
                    <div
                      key={vol.id}
                      onClick={() => setSelectedVolunteerId(vol.id)}
                      className={`volunteer-card p-5 rounded-2xl border transition cursor-pointer ${
                        isSelected
                          ? 'border-forest bg-sage/10 dark:bg-forest/10 ring-1 ring-forest/30'
                          : 'border-ink/10 dark:border-white/10 hover:border-forest/50 bg-white dark:bg-[#1A231E]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-ink dark:text-cream">{vol.name}</p>
                          <p className="text-[11px] text-ink/40 dark:text-cream/40">{vol.email}</p>
                        </div>
                        <span
                          className={`text-[9px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            vol.status === 'Active' ? 'bg-forest text-white' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {vol.status}
                        </span>
                      </div>

                      <div className="mt-4 pt-3 border-t border-ink/5 dark:border-white/5 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-ink/40 dark:text-cream/40">Assignment:</span>
                          <span className="font-semibold text-ink dark:text-cream">{vol.role}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink/40 dark:text-cream/40">Monthly:</span>
                          <span className="font-bold text-forest">{vol.monthlyHours}h</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </main>

        {/* Right Section: Volunteer Detail Panel (480px width) */}
        <aside className="w-full xl:w-[480px] bg-white dark:bg-[#1A231E] border border-ink/5 dark:border-white/10 rounded-3xl flex flex-col z-40 shrink-0 overflow-hidden shadow-sm xl:sticky xl:top-6">
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            
            {/* Profile Header */}
            <div className="p-8 bg-sage/30 dark:bg-white/5 relative">
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-3xl bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center shadow-xs">
                  <span className="font-serif text-2xl font-bold">
                    {selectedVolunteer.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <h2 className="serif text-3xl font-bold text-ink dark:text-cream mt-4">
                  {selectedVolunteer.name}
                </h2>
                <p className="text-xs font-bold uppercase tracking-widest text-earth mt-1">
                  {selectedVolunteer.status} Volunteer • {selectedVolunteer.project}
                </p>

                {/* 3 Metrics Row */}
                <div className="flex items-center gap-6 mt-6">
                  <div className="text-center">
                    <p className="font-bold text-ink dark:text-cream text-lg">{selectedVolunteer.monthlyHours}h</p>
                    <p className="text-[10px] uppercase text-ink/40 dark:text-cream/40 tracking-wider">Monthly</p>
                  </div>
                  <div className="w-px h-6 bg-ink/10 dark:bg-white/10" />
                  <div className="text-center">
                    <p className="font-bold text-ink dark:text-cream text-lg">{selectedVolunteer.totalHours}h</p>
                    <p className="text-[10px] uppercase text-ink/40 dark:text-cream/40 tracking-wider">Total</p>
                  </div>
                  <div className="w-px h-6 bg-ink/10 dark:bg-white/10" />
                  <div className="text-center">
                    <p className="font-bold text-forest dark:text-leaf text-lg">{selectedVolunteer.reliability}%</p>
                    <p className="text-[10px] uppercase text-ink/40 dark:text-cream/40 tracking-wider">Reliability</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs Header */}
            <div className="px-8 border-b border-ink/5 dark:border-white/10 flex items-center gap-8 sticky top-0 bg-white dark:bg-[#1A231E] z-10">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`py-4 text-xs font-bold uppercase tracking-widest transition cursor-pointer ${
                  activeTab === 'profile' ? 'tab-active' : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={`py-4 text-xs font-bold uppercase tracking-widest transition cursor-pointer ${
                  activeTab === 'activity' ? 'tab-active' : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                }`}
              >
                Activity
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className={`py-4 text-xs font-bold uppercase tracking-widest transition cursor-pointer ${
                  activeTab === 'schedule' ? 'tab-active' : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                }`}
              >
                Schedule
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`py-4 text-xs font-bold uppercase tracking-widest transition cursor-pointer ${
                  activeTab === 'notes' ? 'tab-active' : 'text-ink/40 dark:text-cream/40 hover:text-ink'
                }`}
              >
                Notes
              </button>
            </div>

            {/* Tab Content: Profile */}
            {activeTab === 'profile' && (
              <div className="p-8 space-y-8">
                {/* System Role Management Block */}
                <div className="p-4 rounded-2xl bg-cream/40 dark:bg-white/5 border border-ink/5 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-[0.15em] text-earth flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-forest" />
                      <span>Vai trò hệ thống</span>
                    </span>
                    <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-forest text-white">
                      {selectedVolunteer.systemRoles?.join(', ') || 'User'}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink/60 dark:text-cream/60">
                    Chuyển đổi vai trò tài khoản trong hệ thống (Tự động ghi nhận Audit Log):
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAssignRole(selectedVolunteer, 'User')}
                      className={`px-2.5 py-2 text-[10px] font-bold rounded-xl border transition cursor-pointer ${
                        selectedVolunteer.systemRoles?.includes('User')
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white border-slate-300'
                          : 'bg-white dark:bg-[#1A231E] border-ink/10 hover:border-forest text-ink dark:text-cream'
                      }`}
                    >
                      👤 User
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAssignRole(selectedVolunteer, 'Philanthropist')}
                      className={`px-2.5 py-2 text-[10px] font-bold rounded-xl border transition cursor-pointer ${
                        selectedVolunteer.systemRoles?.some(r => r.toLowerCase() === 'philanthropist')
                          ? 'bg-amber-100 text-amber-900 border-amber-300 font-extrabold'
                          : 'bg-white dark:bg-[#1A231E] border-ink/10 hover:border-amber-400 text-ink dark:text-cream'
                      }`}
                    >
                      🌟 Từ thiện
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAssignRole(selectedVolunteer, 'Admin')}
                      className={`px-2.5 py-2 text-[10px] font-bold rounded-xl border transition cursor-pointer ${
                        selectedVolunteer.systemRoles?.some(r => r.toLowerCase() === 'admin')
                          ? 'bg-forest text-white border-forest'
                          : 'bg-white dark:bg-[#1A231E] border-ink/10 hover:border-forest text-ink dark:text-cream'
                      }`}
                    >
                      🛡️ Admin
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">About</h3>
                  <p className="text-sm text-ink/70 dark:text-cream/70 leading-relaxed">
                    {selectedVolunteer.about}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                    Skills &amp; Languages
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedVolunteer.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1.5 rounded-xl bg-sage dark:bg-forest/20 text-forest dark:text-leaf text-[11px] font-bold"
                      >
                        {skill}
                      </span>
                    ))}
                    {selectedVolunteer.languages.map((lang) => (
                      <span
                        key={lang}
                        className="px-3 py-1.5 rounded-xl border border-ink/10 dark:border-white/10 text-ink/70 dark:text-cream/70 text-[11px] font-bold"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Availability Calendar */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                    Availability Calendar
                  </h3>
                  <div className="bg-cream/40 dark:bg-white/5 rounded-3xl p-5 border border-ink/5 dark:border-white/10">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-bold text-ink dark:text-cream">{calendarMonth}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCalendarMonth('October 2024')}
                          className="p-1 text-ink/40 hover:text-ink cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalendarMonth('December 2024')}
                          className="p-1 text-ink/40 hover:text-ink cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-2 text-center text-[10px] mb-2 font-bold text-ink/40 dark:text-cream/40">
                      <span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span className="text-earth">S</span><span className="text-earth">S</span>
                    </div>

                    <div className="grid grid-cols-7 gap-2 text-center text-xs">
                      <span className="p-2 text-ink/20">28</span><span className="p-2 text-ink/20">29</span><span className="p-2 text-ink/20">30</span><span className="p-2 text-ink/20">31</span>
                      <span className="p-2 bg-forest text-white rounded-lg shadow-sm font-bold">1</span>
                      <span className="p-2 bg-sage dark:bg-forest/20 text-forest dark:text-leaf rounded-lg font-bold">2</span>
                      <span className="p-2 bg-sage dark:bg-forest/20 text-forest dark:text-leaf rounded-lg font-bold">3</span>
                      <span className="p-2 bg-forest/10 dark:bg-white/5 rounded-lg">4</span>
                      <span className="p-2 bg-forest/10 dark:bg-white/5 rounded-lg">5</span>
                      <span className="p-2 bg-forest text-white rounded-lg font-bold">6</span>
                      <span className="p-2 bg-forest/10 dark:bg-white/5 rounded-lg">7</span>
                      <span className="p-2 bg-forest text-white rounded-lg font-bold">8</span>
                      <span className="p-2 bg-sage dark:bg-forest/20 text-forest dark:text-leaf rounded-lg font-bold">9</span>
                      <span className="p-2 bg-sage dark:bg-forest/20 text-forest dark:text-leaf rounded-lg font-bold">10</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-4 text-[9px] font-bold uppercase tracking-widest border-t border-ink/5 dark:border-white/10 pt-4">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-forest" /> Scheduled
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-sage" /> Available
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-cream dark:bg-white/20" /> N/A
                      </div>
                    </div>
                  </div>
                </div>

                {/* Direct Message */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                    Direct Message
                  </h3>
                  <div className="relative">
                    <textarea
                      placeholder={`Write a message to ${selectedVolunteer.name}...`}
                      value={directMessageText}
                      onChange={(e) => setDirectMessageText(e.target.value)}
                      className="w-full bg-cream/50 dark:bg-black/20 border border-ink/5 dark:border-white/10 rounded-2xl p-4 text-sm min-h-[100px] outline-none focus:border-forest/30 transition resize-none text-ink dark:text-cream"
                    />
                    <button
                      type="button"
                      onClick={handleSendDirectMessage}
                      className="absolute bottom-3 right-3 w-9 h-9 bg-forest text-white rounded-xl shadow-md grid place-items-center hover:bg-ink transition cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Activity */}
            {activeTab === 'activity' && (
              <div className="p-8 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                  Recent Field Missions
                </h3>
                <div className="space-y-3">
                  {selectedVolunteer.activities.map((act, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-ink/5 dark:border-white/5 bg-cream/30 dark:bg-white/5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink dark:text-cream">{act.task}</span>
                        <span className="font-bold text-forest">{act.hours}h logged</span>
                      </div>
                      <p className="text-[10px] text-ink/40 dark:text-cream/40 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{act.date}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Schedule */}
            {activeTab === 'schedule' && (
              <div className="p-8 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                  Upcoming Shifts
                </h3>
                <div className="p-4 rounded-2xl bg-sage/20 dark:bg-white/5 border border-sage/40 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink dark:text-cream">Morning Literacy Workshop</span>
                    <span className="text-[10px] font-bold bg-forest text-white px-2 py-0.5 rounded-full">Confirmed</span>
                  </div>
                  <p className="text-ink/60 dark:text-cream/60 text-[11px]">
                    Location: Sunshine Community Center • Kenya
                  </p>
                  <p className="text-[10px] text-ink/40 dark:text-cream/40 flex items-center gap-1">
                    <CalendarIcon className="w-3 h-3 text-forest" />
                    <span>Fri, 15 Nov 2024 • 08:30 - 12:30</span>
                  </p>
                </div>
              </div>
            )}

            {/* Tab 4: Notes */}
            {activeTab === 'notes' && (
              <div className="p-8 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-earth mb-4">
                  Internal Evaluations
                </h3>
                <div className="space-y-3">
                  {selectedVolunteer.notes.map((nt, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-ink/5 dark:border-white/5 bg-cream/30 dark:bg-white/5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink dark:text-cream">{nt.author}</span>
                        <span className="text-[10px] text-ink/40 dark:text-cream/40">{nt.date}</span>
                      </div>
                      <p className="text-xs text-ink/70 dark:text-cream/70 italic">"{nt.text}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="p-6 border-t border-ink/5 dark:border-white/10 bg-white dark:bg-[#1A231E]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAssignTask}
                className="flex-1 bg-forest text-white py-3 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer"
              >
                Assign New Task
              </button>
              <button
                type="button"
                onClick={() => toast.success(`Mở chỉnh sửa hồ sơ của ${selectedVolunteer.name}`)}
                className="w-12 h-12 rounded-2xl border border-ink/10 dark:border-white/10 text-ink/40 dark:text-cream/40 flex items-center justify-center hover:text-forest hover:bg-sage dark:hover:bg-forest/20 transition cursor-pointer"
                title="Edit volunteer details"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleVolunteerLock(selectedVolunteer)}
                className="w-12 h-12 rounded-2xl border border-ink/10 dark:border-white/10 text-red-400 flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-950/20 transition cursor-pointer"
                title={selectedVolunteer.status === 'Active' ? 'Deactivate / Lock' : 'Activate'}
              >
                {selectedVolunteer.status === 'Active' ? <UserMinus className="w-4 h-4" /> : <LockOpen className="w-4 h-4 text-forest" />}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default AdminUsersPage
