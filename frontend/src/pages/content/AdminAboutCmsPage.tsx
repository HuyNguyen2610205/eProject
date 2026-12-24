import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ExternalLink,
  Eye,
  FileEdit,
  FileText,
  Globe,
  ImageIcon,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import { useAboutPagesQuery, useUpdateAboutPageMutation } from '@/pages/content/useContentQuery'
import { AboutPageContent } from '@/types/content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { SimpleMarkdown } from '@/components/common/SimpleMarkdown'
import { formatDate } from '@/utils/format'

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: string[] } | undefined
    if (data?.errors?.length) return data.errors.join(' | ')
    if (data?.message) return data.message
  }
  if (err instanceof Error) return err.message
  return fallback
}

const QUICK_BANNER_PRESETS: { label: string; url: string }[] = [
  { label: 'Trang chủ / Sứ mệnh', url: '/hero-background.jpg' },
  { label: 'Lớp học vùng cao', url: '/classroom-library.jpg' },
  { label: 'Đội ngũ điều hành', url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Tuyển dụng & Tình nguyện', url: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Trẻ em & Thành tựu', url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Đối tác & Bảo trợ', url: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80' },
  { label: 'Báo chí & Truyền thông', url: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80' },
]

const ABOUT_PAGE_TEMPLATES: AboutPageContent[] = [
  {
    id: 1,
    slug: 'what-we-do',
    title: 'Chúng Tôi Làm Gì (What We Do)',
    content: `Rooted Together là tổ chức phi lợi nhuận hoạt động với sứ mệnh kết nối nguồn lực cộng đồng trực tiếp đến những địa bàn khó khăn nhất, kiến tạo những thay đổi căn cơ và bền vững thay vì cứu trợ ngắn hạn.

### 4 Trụ Cột Chiến Lược

- **Giáo Dục Khai Phóng & Tri Thức Xanh**: Xây mới và kiên cố hóa các điểm trường vùng cao, trang bị thư viện số, tủ sách mở và bảo trợ học bổng dài hạn cho trẻ em đồng bào thiểu số có nguy cơ bỏ học.
- **Y Tế Cơ Sở & Dinh Dưỡng Thực Địa**: Tổ chức các đoàn y bác sĩ lưu động khám chữa bệnh miễn phí, tài trợ phẫu thuật tim nhân đạo cho trẻ em và đảm bảo các bữa ăn bán trú đủ chất dinh dưỡng tại trường học vùng sâu.
- **Nước Sạch Năng Lượng Mặt Trời & Môi Trường**: Khoan giếng nước ngọt, lắp đặt hệ thống lọc nước tự động vận hành bằng điện mặt trời tại các bản làng hạn hán, đồng thời phục hồi các cánh rừng đầu nguồn bản địa.
- **Sinh Kế Bền Vững & Tự Chủ Kinh Tế**: Chuyển giao kỹ thuật canh tác nông nghiệp thích ứng khí hậu, đào tạo nghề dệt thổ cẩm truyền thống và cấp vốn hạt giống vi mô cho phụ nữ vùng cao.

> **Cam kết 100% Sổ Cái Minh Bạch**: 100% các khoản đóng góp từ cộng đồng đều được giải ngân trực tiếp cho dự án thực địa. Toàn bộ chi phí vận hành nền tảng được tài trợ riêng biệt bởi các nhà bảo trợ sáng lập.`,
    bannerUrl: '/hero-background.jpg',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 2,
    slug: 'our-mission',
    title: 'Sứ Mệnh & Tầm Nhìn (Our Mission & Vision)',
    content: `Chúng tôi tin rằng mọi trẻ em và cộng đồng, dù ở đỉnh núi xa xôi hay hải đảo cách trở, đều xứng đáng có một điểm tựa vững chãi để tự tin vươn lên làm chủ tương lai của chính mình.

### Sứ Mệnh Của Chúng Tôi
Kiến tạo những tác động xã hội mang tính "gốc rễ" (Rooted) thông qua việc kết hợp công nghệ minh bạch thời gian thực với sự đồng hành kiên trì tại hiện trường, xóa bỏ rào cản bất bình đẳng trong giáo dục, chăm sóc sức khỏe và cơ hội sinh kế.

### Tầm Nhìn Chiến Lược 2030
Trở thành hệ sinh thái thiện nguyện minh bạch và đáng tin cậy hàng đầu khu vực, đồng hành cùng hơn **100.000 trẻ em và hộ gia đình khó khăn** xây dựng cuộc sống tự chủ, hạnh phúc và bền vững.

### 4 Giá Trị Cốt Lõi

1. **Liêm Chính (Integrity)**: Trung thực tuyệt đối trong mọi báo cáo số liệu, từ nguồn thu đến từng đồng giải ngân tại thực địa.
2. **Minh Bạch Tuyệt Đối (Radical Transparency)**: Mọi giao dịch được ghi nhận công khai trên hệ thống sổ cái điện tử, cho phép nhà hảo tâm truy vết bất kỳ lúc nào.
3. **Tận Tâm Phụng Sự (Devoted Service)**: Đặt con người và cộng đồng bản địa vào trung tâm của mọi quyết định can thiệp.
4. **Bền Vững Lâu Dài (Lasting Impact)**: Không tạo sự phụ thuộc cứu trợ, mà trang bị năng lực tự lực cho người dân địa phương.`,
    bannerUrl: '/classroom-library.jpg',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 3,
    slug: 'our-team',
    title: 'Đội Ngũ Điều Hành & Quản Trị (Our Team & Governance)',
    content: `Sức mạnh của Rooted Together bắt nguồn từ sự kết hợp hài hòa giữa những trái tim nhân hậu và những cái đầu chuyên nghiệp, kỷ luật cao.

### Cơ Cấu Quản Trị Độc Lập

- **Hội Đồng Cố Vấn Chiến Lược**: Quy tụ các chuyên gia hàng đầu về phát triển cộng đồng, y tế công cộng và luật pháp nhân đạo quốc tế, định hướng chiến lược dài hạn và thẩm định tác động xã hội.
- **Ban Giám Đốc Điều Hành**: Các nhà quản lý dự án dày dạn kinh nghiệm, chịu trách nhiệm triển khai ngân sách, phân bổ nguồn lực và vận hành các chương trình thực địa hàng ngày.
- **Mạng Lưới Điều Phối Viên Tiền Tuyến (Frontline Team)**: Những người con của bản làng, các cán bộ xã hội bám chốt thường trực tại các điểm trường và trạm y tế vùng cao để đảm bảo viện trợ đến đúng người, đúng thời điểm.
- **Ban Kiểm Toán & Giám Sát Tài Chính Độc Lập**: Đảm bảo toàn bộ quy trình thu chi tuân thủ nghiêm ngặt chuẩn mực kế toán kiểm toán quốc tế, ngăn ngừa tối đa rủi ro thất thoát.

> Mỗi thành viên của Rooted Together làm việc với tinh thần tôn trọng sâu sắc bản sắc văn hóa địa phương, lắng nghe tiếng nói từ cơ sở để đồng hành cùng người dân vượt khó.`,
    bannerUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 4,
    slug: 'career-with-us',
    title: 'Cơ Hội Nghề Nghiệp & Tình Nguyện (Careers & Volunteering)',
    content: `Tại Rooted Together, công việc của bạn không chỉ là một nghề nghiệp, mà là hành trình mỗi ngày biến tình thương thành những thay đổi có thật cho hàng ngàn cuộc đời.

### Các Vị Trí Thường Xuyên Tuyển Dụng

- **Cán Bộ Điều Phối Dự Án Thực Địa (Field Project Coordinator)**: Trực tiếp bám sát các dự án xây trường, lắp đặt giếng nước và điều phối nguồn trợ cấp tại vùng cao Tây Bắc và Tây Nguyên.
- **Chuyên Viên Truyền Thông & Kể Chuyện Cộng Đồng (Content & Storytelling Specialist)**: Ghi lại những thước phim, câu chuyện chân thực về nghị lực của các em nhỏ và tinh thần sẻ chia của các nhà hảo tâm.
- **Kỹ Sư Phần Mềm & Dữ Liệu Thiện Nguyện (Fullstack/Data Engineer)**: Phát triển và tối ưu nền tảng số hóa minh bạch, hệ thống cấp phát chứng từ tự động và bảng điều khiển dữ liệu tác động.

### Chương Trình Tình Nguyện Viên Tiên Phong (Rooted Frontline Volunteers)

- Cơ hội tham gia các chuyến xe y tế lưu động, lớp học hè dạy bơi và kỹ năng sống cho học sinh nghèo.
- Được tập huấn chuyên sâu về sơ cứu y tế cơ bản, kỹ năng sinh tồn thực địa và đạo đức công tác xã hội.
- Được cấp giấy chứng nhận đóng góp xã hội chính thức từ Rooted Together và bảo hiểm an toàn trong suốt các đợt công tác thực địa.

*Liên hệ nộp hồ sơ hoặc đăng ký tình nguyện qua email: **careers@rootedtogether.org**.*`,
    bannerUrl: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 5,
    slug: 'our-achievements',
    title: 'Dấu Ấn Tác Động & Cột Mốc (Our Achievements & Milestones)',
    content: `Sau chặng đường 5 năm bền bỉ cống hiến, Rooted Together tự hào ghi dấu những đổi thay tích cực bằng các con số thực chứng tại thực địa:

### Những Dấu Ấn Thực Tế

- **18 Điểm Trường & Thư Viện Mới**: Thay thế hoàn toàn các lớp học tranh tre nứa lá tạm bợ bằng những phòng học kiên cố, khang trang chống bão lũ.
- **1.450+ Học Sinh Vùng Cao**: Được nhận học bổng bảo trợ ăn học trọn vẹn, không một em nào phải bỏ học vì hoàn cảnh kinh tế gia đình.
- **3.200 Bữa Ăn Dinh Dưỡng Mỗi Tuần**: Cung cấp đầy đủ dưỡng chất qua dự án bếp ăn bán trú tại các điểm trường xa xôi.
- **12 Trạm Lọc Nước Năng Lượng Mặt Trời**: Cung cấp nguồn nước uống sạch tinh khiết cho hơn **8.000 đồng bào** và học sinh.
- **520 Chị Em Phụ Nữ Bản Địa**: Được đào tạo nghề thủ công dệt vải thổ cẩm và hỗ trợ đầu ra sản phẩm, tăng thu nhập bình quân 65%.

### Dòng Thời Gian Phát Triển

- **2021**: Đặt viên gạch đầu tiên tại các bản nghèo Mèo Vạc (Hà Giang) với 2 lớp học mầm non kiên cố.
- **2023**: Triển khai nền tảng số hóa quản lý tài trợ, phát hành biên nhận quyên góp điện tử đầu tiên tại Việt Nam.
- **2025**: Đạt cột mốc 100% Sổ cái minh bạch thời gian thực, tỷ lệ giải ngân thực địa đạt 88.4% tổng nguồn thu.
- **2026**: Mở rộng mạng lưới liên minh 8 chương trình cứu trợ bền vững trên khắp 3 miền đất nước.`,
    bannerUrl: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 6,
    slug: 'our-supporters',
    title: 'Nhà Hảo Tâm & Đối Tác Bảo Trợ (Our Supporters & Partners)',
    content: `Hành trình gieo mầm hy vọng của Rooted Together sẽ không thể trở thành hiện thực nếu thiếu đi sự tin tưởng và chung tay của cộng đồng nhà hảo tâm và các đối tác đồng hành.

### Lời Tri Ân Sâu Sắc

Chúng tôi xin gửi lời cảm tạ chân thành nhất tới:
- **Hơn 12.000 Nhà Hảo Tâm Cá Nhân & Gia Đình**: Những người âm thầm trích từng phần thu nhập hàng tháng để tiếp sức cho các em nhỏ đến trường.
- **Khối Doanh Nghiệp Có Trách Nhiệm Xã Hội (CSR Partners)**: Các tập đoàn công nghệ, ngân hàng và doanh nghiệp sản xuất đã tài trợ kinh phí xây dựng trường học, lắp đặt trạm nước sạch và hệ thống điện mặt trời.
- **Các Quỹ Từ Thiện & Tổ Chức Phi Chính Phủ Đồng Minh**: Phối hợp chuyên môn trong công tác y tế, giáo dục đặc biệt và phục hồi môi trường sinh thái.

### Chính Sách Vinh Danh & Báo Cáo Tài Trợ

- Mọi đóng góp, dù nhỏ nhất, đều được ghi nhận trang trọng trên **Sổ Vàng Tri Ân Điện Tử** của tổ chức.
- Các đối tác doanh nghiệp bảo trợ dự án được cung cấp báo cáo tác động chi tiết (Impact Report) kèm hình ảnh thực địa và chứng từ kiểm toán hoàn thành công trình theo từng quý.`,
    bannerUrl: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
  {
    id: 7,
    slug: 'read-about-us',
    title: 'Báo Chí & Truyền Thông (Read About Us / In the Media)',
    content: `Hành trình cống hiến bền bỉ của Rooted Together vinh dự được các cơ quan báo đài, truyền hình quốc gia và độc giả cả nước ghi nhận và lan tỏa:

### Phóng Sự & Bài Báo Tiêu Biểu

- **Đài Truyền Hình Việt Nam (VTV1) — Chương trình Việc Tử Tế**:
  *"Dòng nước mát ngọt ngào hồi sinh sự sống nơi buôn làng khô hạn"* — Phóng sự ghi lại niềm hân hoan của bà con khi trạm bơm năng lượng mặt trời chính thức hoạt động.
- **Báo Tuổi Trẻ Online**:
  *"Những lớp học bừng sáng giữa mây ngàn Tây Bắc"* — Phản ánh tinh thần học tập kiên cường của các em nhỏ tại điểm trường mới khang trang do Rooted Together khánh thành.
- **Chuyên Mục Nhân Ái — Báo Điện Tử VnExpress**:
  *"Mô hình thiện nguyện ứng dụng công nghệ minh bạch 100% tại Việt Nam"* — Phân tích bước đột phá trong việc công khai từng đồng quyên góp theo thời gian thực.
- **Báo Tiền Phong & Báo Lao Động**:
  *"Nối dài những vòng tay: Khi tình nguyện viên trở thành chỗ dựa cho trẻ em mồ côi sau bão lũ"*.

### Bộ Tư Liệu Báo Chí (Press Kit) & Liên Hệ Phỏng Vấn

- Tải về logo chuẩn nhận diện, ảnh thực địa độ phân giải cao và hồ sơ năng lực tại: \`media.rootedtogether.org\`
- Mọi đề nghị phỏng vấn, quay phóng sự xin vui lòng gửi về: **press@rootedtogether.org** hoặc Hotline Truyền thông: **+84 (0) 24 3899 6688**.`,
    bannerUrl: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80',
    isPublished: true,
    updatedAt: '2026-11-15T00:00:00Z',
  },
]

const EMPTY_ABOUT_PAGES: AboutPageContent[] = []

export function AdminAboutCmsPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: displayPages = EMPTY_ABOUT_PAGES, isLoading, error, refetch } = useAboutPagesQuery(true)
  const updateMutation = useUpdateAboutPageMutation()

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [editorTab, setEditorTab] = useState<'edit' | 'preview'>('edit')

  // Tự động chọn slug đầu tiên khi load xong pages
  useEffect(() => {
    if (!displayPages.some(page => page.slug === selectedSlug)) {
      setSelectedSlug(displayPages[0]?.slug ?? null)
    }
  }, [displayPages, selectedSlug])

  // Sync form inputs khi chọn trang khác
  useEffect(() => {
    const page = displayPages.find((p) => p.slug === selectedSlug)
    if (page) {
      setTitle(page.title)
      setContent(page.content)
      setBannerUrl(page.bannerUrl ?? '')
      setIsPublished(page.isPublished)
    }
  }, [selectedSlug, displayPages])

  const handleResetToPreset = () => {
    if (!selectedSlug) return
    const preset = ABOUT_PAGE_TEMPLATES.find((p) => p.slug === selectedSlug)
    if (preset) {
      setTitle(preset.title)
      setContent(preset.content)
      setBannerUrl(preset.bannerUrl ?? '')
      setIsPublished(preset.isPublished)
      toast.info(`Đã nạp nội dung mẫu chuẩn cho mục: ${preset.title}`)
    }
  }

  const handleSave = async () => {
    if (!selectedSlug) return
    if (!title.trim()) {
      toast.error(t('aboutCms.editor.title'))
      return
    }
    if (!content.trim()) {
      toast.error(t('aboutCms.editor.content'))
      return
    }

    try {
      const response = await updateMutation.mutateAsync({
        slug: selectedSlug,
        data: {
          title: title.trim(),
          content: content.trim(),
          bannerUrl: bannerUrl.trim() || null,
          isPublished,
        },
      })
      if (response.success) {
        toast.success(response.message || t('aboutCms.messages.saveSuccess'))
      } else {
        toast.error(response.message || t('aboutCms.messages.saveError'))
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t('aboutCms.messages.saveError')))
    }
  }

  const selectedPage = displayPages.find((p) => p.slug === selectedSlug)
  const publishedCount = displayPages.filter((p) => p.isPublished).length
  const isSaving = updateMutation.isPending

  return (
    <div className="mx-auto max-w-7xl font-sans text-[#171D18] dark:text-[#ECF2EA] p-4 sm:p-6 lg:p-8">
      {/* Action Header */}
      {selectedSlug && (
        <div className="flex items-center justify-end pb-4">
          <a
            href={`/about/${selectedSlug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEC0B7] bg-white px-3.5 py-2 text-xs font-semibold text-[#224F39] hover:bg-[#EFF5ED] dark:border-[#2C362F] dark:bg-[#1A221C] dark:text-[#ECF2EA] transition-colors"
          >
            <Globe className="h-3.5 w-3.5 text-[#3A674F]" />
            <span>{t('campaigns.actions.viewPublic')}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DEC0B7] bg-white p-4 shadow-2xs dark:border-[#2C362F] dark:bg-[#1A221C]">
          <p className="text-xs font-medium uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">{t('aboutCms.kpi.totalPages')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#171D18] dark:text-[#ECF2EA]">{displayPages.length}</p>
          <p className="mt-1 text-xs text-[#57423B] dark:text-[#A1B0A4]">About Us CMS</p>
        </div>

        <div className="rounded-2xl border border-[#DEC0B7] bg-white p-4 shadow-2xs dark:border-[#2C362F] dark:bg-[#1A221C]">
          <p className="text-xs font-medium uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">{t('aboutCms.kpi.published')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#3A674F] dark:text-[#BCEECF]">{publishedCount}</p>
          <p className="mt-1 text-xs text-[#57423B] dark:text-[#A1B0A4]">{t('status.active')}</p>
        </div>

        <div className="rounded-2xl border border-[#DEC0B7] bg-white p-4 shadow-2xs dark:border-[#2C362F] dark:bg-[#1A221C]">
          <p className="text-xs font-medium uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">{t('aboutCms.kpi.drafts')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#9F3C16] dark:text-[#FFB59C]">{displayPages.length - publishedCount}</p>
          <p className="mt-1 text-xs text-[#57423B] dark:text-[#A1B0A4]">{t('status.draft')}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#DEC0B7] bg-white py-20 text-[#57423B] dark:border-[#2C362F] dark:bg-[#1A221C]">
          <Loader2 className="h-6 w-6 animate-spin text-[#9F3C16]" />
          <p className="text-sm font-medium">Đang tải danh sách trang CMS...</p>
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-[#DEC0B7] bg-white p-6 dark:border-[#2C362F] dark:bg-[#1A221C]">
          <ErrorState message={error instanceof Error ? error.message : 'Không tải được danh sách trang CMS.'} onRetry={() => void refetch()} />
        </div>
      ) : displayPages.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#DEC0B7] bg-white p-12 text-center dark:border-[#2C362F] dark:bg-[#1A221C]">
          <EmptyState
            icon={FileText}
            title="Chưa có trang CMS nào"
            description="Cần nạp dữ liệu mặc định 7 trang con About Us vào cơ sở dữ liệu."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-4">
            <div className="overflow-hidden rounded-2xl border border-[#DEC0B7] bg-white shadow-2xs dark:border-[#2C362F] dark:bg-[#1A221C]">
              <div className="border-b border-[#DEC0B7] bg-[#EFF5ED] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#224F39] dark:border-[#2C362F] dark:bg-[#151D16] dark:text-[#BCEECF]">
                {t('sidebar.aboutCms')}
              </div>
              <ul className="divide-y divide-[#DEC0B7]/60 dark:divide-[#2C362F]">
                {displayPages.map((page) => {
                  const isSelected = selectedSlug === page.slug
                  return (
                    <li key={page.slug}>
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(page.slug)}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`flex w-full items-center justify-between gap-3 p-3.5 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-l-4 border-l-[#9F3C16] bg-[#BCEECF]/20 font-semibold text-[#224F39] dark:bg-[#224F39]/30 dark:text-[#BCEECF]'
                            : 'text-[#171D18] hover:bg-[#F5FBF3] dark:text-[#ECF2EA] dark:hover:bg-[#151D16]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-sm text-[#171D18] dark:text-[#ECF2EA]">{page.title}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-[#57423B] dark:text-[#A1B0A4]">/{page.slug}</p>
                        </div>
                        {page.isPublished ? (
                          <Badge className="shrink-0 rounded-full border border-[#BCEECF] bg-[#BCEECF]/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#224F39] dark:border-[#224F39] dark:bg-[#224F39]/50 dark:text-[#BCEECF]">
                            {t('status.active')}
                          </Badge>
                        ) : (
                          <Badge className="shrink-0 rounded-full border border-[#DEC0B7] bg-[#EFF5ED] px-2 py-0.5 text-[9px] font-medium text-[#57423B] dark:border-[#3A453C] dark:bg-[#121713] dark:text-[#A1B0A4]">
                            {t('status.draft')}
                          </Badge>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </aside>

          {/* Editor Workspace */}
          <div className="lg:col-span-8">
            {selectedPage && (
              <div className="rounded-2xl border border-[#DEC0B7] bg-white p-6 shadow-2xs dark:border-[#2C362F] dark:bg-[#1A221C]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#DEC0B7] pb-4 dark:border-[#2C362F]">
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA]">
                      {selectedPage.title}
                    </h2>
                    <p className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                      {t('aboutCms.kpi.lastUpdated')}: {formatDate(selectedPage.updatedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetToPreset}
                      className="rounded-xl border-[#DEC0B7] text-[#57423B] hover:text-[#224F39] hover:bg-[#EFF5ED] text-xs gap-1.5 cursor-pointer dark:border-[#2C362F] dark:text-[#A1B0A4]"
                      title="Nạp lại nội dung mẫu chuẩn cho mục này"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Mẫu chuẩn</span>
                    </Button>

                    <div className="flex rounded-xl border border-[#DEC0B7] p-0.5 dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#151D16]">
                      <button
                        type="button"
                        onClick={() => setEditorTab('edit')}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                          editorTab === 'edit'
                            ? 'bg-[#3A674F] text-white shadow-xs'
                            : 'text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4]'
                        }`}
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        {t('campaigns.actions.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorTab('preview')}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                          editorTab === 'preview'
                            ? 'bg-[#3A674F] text-white shadow-xs'
                            : 'text-[#57423B] hover:text-[#171D18] dark:text-[#A1B0A4]'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {t('aboutCms.editor.preview')}
                      </button>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-[#171D18] dark:text-[#ECF2EA] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        className="h-4 w-4 rounded-md border-[#DEC0B7] text-[#9F3C16] focus:ring-[#9F3C16]"
                      />
                      <span>{t('aboutCms.editor.publishStatus')}</span>
                    </label>
                  </div>
                </div>

                {editorTab === 'edit' ? (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="cms-title" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                        {t('aboutCms.editor.title')} *
                      </label>
                      <Input
                        id="cms-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="rounded-xl border-[#DEC0B7] focus:border-[#9F3C16] dark:border-[#2C362F] dark:bg-[#121713]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="cms-banner" className="block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                          {t('aboutCms.editor.banner')}
                        </label>
                        <span className="text-[11px] text-[#8A726A] flex items-center gap-1">
                          <ImageIcon className="w-3 h-3" /> Gợi ý ảnh nhanh:
                        </span>
                      </div>
                      <Input
                        id="cms-banner"
                        value={bannerUrl}
                        onChange={(e) => setBannerUrl(e.target.value)}
                        placeholder="https://images.unsplash.com/photo-..."
                        className="rounded-xl border-[#DEC0B7] focus:border-[#9F3C16] dark:border-[#2C362F] dark:bg-[#121713]"
                      />

                      {/* Quick Banner Presets */}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {QUICK_BANNER_PRESETS.map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setBannerUrl(preset.url)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                              bannerUrl === preset.url
                                ? 'bg-[#224F39] text-white border-[#224F39]'
                                : 'bg-[#EFF5ED] text-[#57423B] border-[#DEC0B7]/60 hover:bg-[#BCEECF]/30 hover:text-[#224F39] dark:bg-[#151D16] dark:text-[#A1B0A4] dark:border-[#2C362F]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {bannerUrl && (
                        <div className="mt-3 h-32 w-full overflow-hidden rounded-xl border border-[#DEC0B7] bg-[#EFF5ED] relative">
                          <img
                            src={bannerUrl}
                            alt="Banner preview"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="cms-content" className="block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                          {t('aboutCms.editor.content')} (Hỗ trợ Markdown: ###, **, -, &gt;) *
                        </label>
                        <span className="text-[11px] text-[#8A726A]">
                          {content.length} ký tự · {content.split(/\s+/).filter(Boolean).length} từ
                        </span>
                      </div>
                      <textarea
                        id="cms-content"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        rows={14}
                        className="w-full rounded-xl border border-[#DEC0B7] bg-white p-3.5 text-sm leading-relaxed text-[#171D18] placeholder:text-[#8A726A] focus:border-[#9F3C16] focus:outline-none dark:border-[#2C362F] dark:bg-[#121713] dark:text-[#ECF2EA] shadow-2xs font-mono"
                      />
                    </div>

                    <div className="flex justify-end pt-3 border-t border-[#DEC0B7] dark:border-[#2C362F]">
                      <Button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={isSaving}
                        className="rounded-xl bg-[#9F3C16] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#822801] cursor-pointer shadow-xs"
                      >
                        {isSaving ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {t('aboutCms.editor.save')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Preview Mode */
                  <div className="mt-5 space-y-5">
                    {bannerUrl && (
                      <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F]">
                        <img src={bannerUrl} alt="" className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                        <div className="absolute bottom-5 left-5 right-5">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#BCEECF] text-[#224F39] text-[11px] font-bold uppercase tracking-wider mb-2">
                            Xem Trước
                          </span>
                          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">{title}</h1>
                          <p className="text-xs text-[#DEC0B7] mt-1 font-mono">/{selectedSlug}</p>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl border border-[#DEC0B7] bg-[#F5FBF3]/70 p-6 sm:p-8 dark:border-[#2C362F] dark:bg-[#121713]">
                      {!bannerUrl && (
                        <div className="mb-6 pb-4 border-b border-[#DEC0B7]/60 dark:border-[#2C362F]">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#BCEECF] text-[#224F39] text-[11px] font-bold uppercase tracking-wider mb-2">
                            Xem Trước
                          </span>
                          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                            {title}
                          </h1>
                          <p className="text-xs text-[#8A726A] mt-1 font-mono">/{selectedSlug}</p>
                        </div>
                      )}
                      
                      <SimpleMarkdown content={content} />
                    </div>

                    <div className="flex justify-end pt-3 border-t border-[#DEC0B7] dark:border-[#2C362F]">
                      <Button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={isSaving}
                        className="rounded-xl bg-[#9F3C16] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#822801] cursor-pointer shadow-xs"
                      >
                        {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        {t('aboutCms.editor.save')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
export default AdminAboutCmsPage
