import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Heart,
  GraduationCap,
  Trees,
  CalendarDays,
  Users,
  Sparkles,
  MapPin,
} from 'lucide-react'

interface GalleryItem {
  id: string
  title: string
  category: 'all' | 'community' | 'education' | 'environment' | 'events' | 'volunteer'
  categoryLabel: string
  location: string
  description: string
  color: string
}

export function GallerySection() {
  const { t, i18n } = useTranslation('home')
  const isEn = i18n.language?.startsWith('en')
  const [activeTab, setActiveTab] = useState<string>('all')

  const categories = [
    { key: 'all', label: isEn ? 'All Activities' : 'Tất cả hoạt động', icon: Heart },
    { key: 'community', label: isEn ? 'Community Support' : 'Hỗ trợ cộng đồng', icon: Heart },
    { key: 'education', label: isEn ? 'Education Activities' : 'Hoạt động giáo dục', icon: GraduationCap },
    { key: 'environment', label: isEn ? 'Environmental Activities' : 'Bảo vệ môi trường', icon: Trees },
    { key: 'events', label: isEn ? 'Charity Events' : 'Sự kiện thiện nguyện', icon: CalendarDays },
    { key: 'volunteer', label: isEn ? 'Volunteer Programmes' : 'Chương trình tình nguyện', icon: Users },
  ]

  const galleryItems: GalleryItem[] = [
    {
      id: 'g1',
      title: isEn ? 'Delivering 500 gift sets & warm clothing in highlands' : 'Trao tặng 500 suất quà & áo ấm vùng cao',
      category: 'community',
      categoryLabel: 'Community Support',
      location: 'Mèo Vạc, Hà Giang',
      description: isEn
        ? 'Winter humanitarian convoy providing thermal clothing and sustenance to vulnerable mountain households.'
        : 'Chuyến xe thiện nguyện mang hơi ấm mùa đông và nhu yếu phẩm đến các hộ nghèo vùng núi đá.',
      color: 'from-[#3A674F] to-[#224F39]',
    },
    {
      id: 'g2',
      title: isEn ? 'Inaugurating Hope Library & new classrooms' : 'Khánh thành tủ sách Hy Vọng & lớp học mới',
      category: 'education',
      categoryLabel: 'Education Activities',
      location: 'Nam Trà My, Quảng Nam',
      description: isEn
        ? 'Furnishing over 1,200 children books and educational desks for remote primary school pupils.'
        : 'Trang bị hơn 1.200 đầu sách thiếu nhi và bàn ghế học tập cho các em học sinh tiểu học.',
      color: 'from-[#2A4839] to-[#162E22]',
    },
    {
      id: 'g3',
      title: isEn ? 'Planting 2,000 native trees for watershed conservation' : 'Chiến dịch trồng 2.000 cây xanh giữ rừng đầu nguồn',
      category: 'environment',
      categoryLabel: 'Environmental Activities',
      location: 'Cúc Phương National Park, Ninh Bình',
      description: isEn
        ? 'Volunteer-led reforestation mission preventing erosion and preserving pristine watershed sanctuaries.'
        : 'Hoạt động gắn kết tình nguyện viên và người dân địa phương phủ xanh đồi trọc, bảo vệ nguồn nước.',
      color: 'from-[#3A674F] to-[#1E3F2F]',
    },
    {
      id: 'g4',
      title: isEn ? 'Marathon "Smiles of Childhood 2026"' : 'Giải chạy Marathon "Nụ Cười Trẻ Thơ 2026"',
      category: 'events',
      categoryLabel: 'Charity Events',
      location: 'Hoàn Kiếm Lake, Hà Nội',
      description: isEn
        ? 'Annual charity marathon mobilizing 3,000 athletes to sponsor reconstructive surgeries for pediatric facial deformities.'
        : 'Sự kiện thường niên thu hút hơn 3.000 vận động viên gây quỹ phẫu thuật nụ cười cho trẻ em dị tật hàm mặt.',
      color: 'from-[#9F3C16] to-[#6E2408]',
    },
    {
      id: 'g5',
      title: isEn ? 'Free medical checkups & humanitarian drug dispensations' : 'Khám bệnh và phát thuốc nhân đạo miễn phí',
      category: 'volunteer',
      categoryLabel: 'Volunteer Programmes',
      location: 'Cần Giờ, TP. Hồ Chí Minh',
      description: isEn
        ? 'Volunteer physicians providing essential care and medication for 600 solitary elderly and underprivileged families.'
        : 'Đoàn y bác sĩ tình nguyện đã khám và tư vấn sức khỏe cho 600 người già neo đơn và gia đình chính sách.',
      color: 'from-[#7F5300] to-[#543600]',
    },
    {
      id: 'g6',
      title: isEn ? 'Weekend nutritional meals for shelter homes' : 'Bữa cơm dinh dưỡng cuối tuần cho mái ấm',
      category: 'community',
      categoryLabel: 'Community Support',
      location: 'Ánh Sáng Shelter, District 8, HCMC',
      description: isEn
        ? 'Preparing and serving wholesome, hot meals for orphaned and disadvantaged youths.'
        : 'Tự tay nấu và phục vụ các bữa ăn nóng sốt, đầy đủ dinh dưỡng cho các em nhỏ có hoàn cảnh đặc biệt.',
      color: 'from-[#BF542C] to-[#822801]',
    },
  ]

  const filteredItems =
    activeTab === 'all'
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeTab)

  return (
    <section id="gallery" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-inter">
      <div className="text-center max-w-3xl mx-auto space-y-3 mb-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
          <span>{t('gallery.badge')}</span>
        </div>

        <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
          {t('gallery.title')}
        </h2>

        <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

        <p className="text-base text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
          {t('gallery.description')}
        </p>
      </div>

      {/* Tabs Filter */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
        {categories.map((c) => {
          const isActive = activeTab === c.key
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setActiveTab(c.key)}
              className={`px-4 py-2 rounded-xl transition-all uppercase tracking-wider text-xs font-semibold cursor-pointer ${
                isActive
                  ? 'bg-[#3A674F] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1A221C] text-[#57423B] dark:text-[#A1B0A4] border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#3A674F]'
              }`}
            >
              {c.label}
            </button>
          )
        })}
      </div>

      {/* Grid thẻ ký sự */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#9F3C16] bg-white dark:bg-[#1A221C] overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between group"
          >
            {/* Ảnh đại diện giả lập có gradient */}
            <div className={`h-48 bg-gradient-to-br ${item.color} p-5 flex flex-col justify-between relative overflow-hidden`}>
              <div className="flex items-center justify-between z-10">
                <span className="text-[11px] font-bold tracking-wider uppercase bg-white/90 dark:bg-[#171D18]/90 text-[#171D18] dark:text-[#ECF2EA] px-2.5 py-1 rounded-md shadow-xs">
                  {isEn
                    ? (item.category === 'community' ? 'Community Support' : item.category === 'education' ? 'Education Activities' : item.category === 'environment' ? 'Environmental Activities' : item.category === 'events' ? 'Charity Events' : 'Volunteer Programmes')
                    : (item.category === 'community' ? 'Hỗ trợ cộng đồng' : item.category === 'education' ? 'Hoạt động giáo dục' : item.category === 'environment' ? 'Bảo vệ môi trường' : item.category === 'events' ? 'Sự kiện thiện nguyện' : 'Chương trình tình nguyện')}
                </span>
                <span className="text-[#BCEECF] text-sm">🌿</span>
              </div>
              <div className="z-10">
                <span className="text-xs font-medium text-white/95 flex items-center gap-1.5 drop-shadow-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#FFB59C]" />
                  {item.location}
                </span>
              </div>
              <div className="absolute inset-0 bg-black/15 group-hover:bg-transparent transition-colors" />
            </div>

            {/* Nội dung chi tiết */}
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] mt-2 leading-relaxed font-normal">
                  {item.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#DEC0B7] dark:border-[#2C362F] flex items-center justify-between text-xs text-[#57423B] dark:text-[#A1B0A4]">
                <span className="font-semibold text-[#3A674F] dark:text-[#BCEECF]">{isEn ? 'Frontline Fieldwork' : 'Hoạt động thực địa'}</span>
                <span>{isEn ? 'Verified 2026' : 'Đã thẩm định 2026'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
