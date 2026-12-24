import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubmitQueryMutation } from '@/pages/content/useContentQuery'
import {
  HelpCircle,
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  MessageSquare,
  ChevronDown,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'

interface FaqItem {
  qVi: string
  qEn: string
  aVi: string
  aEn: string
}

const FAQS_DONOR: FaqItem[] = [
  {
    qVi: 'Tiền quyên góp của tôi được chuyển đi như thế nào?',
    qEn: 'How is my donation processed and transferred?',
    aVi: '100% tiền quyên góp của bạn được chuyển vào tài khoản ủy thác phong tỏa và chỉ giải ngân theo từng đợt (tranches) sau khi Ban Thẩm định nghiệm thu công trình tại hiện trường.',
    aEn: '100% of your donation is held in an escrow account and disbursed in milestone tranches upon on-site physical engineering verification.',
  },
  {
    qVi: 'Tôi nhận xác nhận quyên góp như thế nào?',
    qEn: 'How do I receive my donation confirmation?',
    aVi: 'Sau khi quyên góp thành công, bạn sẽ nhận email xác nhận cùng liên kết tra cứu giao dịch. Bạn có thể xem và in biên nhận từ lịch sử quyên góp trong Hồ sơ. Email hiện chưa kèm chứng nhận QR hoặc biên nhận thuế.',
    aEn: 'After a successful donation, you receive a confirmation email with a transaction tracking link. You can view and print your receipt from Donation History in your Profile. The email currently does not include a QR certificate or tax receipt.',
  },
  {
    qVi: 'Có mất phí giao dịch trung gian nào khi quyên góp không?',
    qEn: 'Are there any platform fees or intermediary deductions?',
    aVi: 'Không. Rooted Together áp dụng chính sách 0% phí nền tảng đối với mọi khoản đóng góp từ nhà hảo tâm cá nhân. Toàn bộ chi phí vận hành được tài trợ riêng biệt bởi các nhà sáng lập.',
    aEn: 'No. Rooted Together operates with a 0% platform fee policy for individual donors. All operational and technical overheads are privately endowed.',
  },
]

const FAQS_NGO: FaqItem[] = [
  {
    qVi: 'Làm thế nào để một tổ chức NGO liên kết chiến dịch trên Rooted Together?',
    qEn: 'How can an NGO submit a campaign proposal on Rooted Together?',
    aVi: 'Tổ chức của bạn cần có tư cách pháp nhân phi lợi nhuận tối thiểu 3 năm, có báo cáo tài chính được kiểm toán độc lập và gửi hồ sơ qua biểu mẫu bên dưới.',
    aEn: 'Your organization must hold recognized legal non-profit status for at least 3 years with clean audited financials submitted via our intake form.',
  },
  {
    qVi: 'Quy trình thẩm định thực địa diễn ra trong bao lâu?',
    qEn: 'How long does the on-site verification audit take?',
    aVi: 'Quy trình kéo dài từ 7 đến 14 ngày làm việc, bao gồm khảo sát tọa độ hiện trường, gặp gỡ chính quyền địa phương và phỏng vấn người thụ hưởng.',
    aEn: 'The full audit takes 7 to 14 business days, encompassing geo-tagged on-site inspections and direct beneficiary interviews.',
  },
]

export function ContactPage() {
  const { i18n } = useTranslation()
  const isVi = i18n.language?.startsWith('vi')

  // FAQ Tab State
  const [activeFaqTab, setActiveFaqTab] = useState<'donor' | 'ngo'>('donor')
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0)

  // Form State
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')

  const submitQueryMutation = useSubmitQueryMutation()
  const submitting = useRef(false)
  const [subjectError, setSubjectError] = useState(false)
  const isSubmitting = submitQueryMutation.isPending

  const faqs = activeFaqTab === 'donor' ? FAQS_DONOR : FAQS_NGO

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting.current) return
    if (subject.trim().length > 250) {
      setSubjectError(true)
      return
    }
    if (!fullName.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      toast.error(isVi ? 'Vui lòng điền đầy đủ các trường thông tin.' : 'Please fill all required fields.')
      return
    }

    // Lock synchronously, before React renders the pending state.
    submitting.current = true
    submitQueryMutation.mutate(
      {
        fullName: fullName.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      },
      {
        onSettled: () => { submitting.current = false },
        onSuccess: (res) => {
          if (res.success) {
            toast.success(
              isVi
                ? 'Cảm ơn bạn! Yêu cầu hỗ trợ đã được gửi thành công. Ban điều phối sẽ phản hồi trong vòng 24 giờ làm việc.'
                : 'Thank you! Your query has been submitted. Our team will get back to you within 24 business hours.'
            )
            setFullName('')
            setEmail('')
            setSubject('')
            setMessage('')
          } else {
            toast.error(res.message || (isVi ? 'Có lỗi xảy ra khi gửi tin nhắn.' : 'Error sending message.'))
          }
        },
        onError: (error) => {
          if (axios.isAxiosError(error) && error.response?.status === 400) {
            if (error.response.data?.errors?.Subject) setSubjectError(true)
            else toast.error(isVi ? 'Vui lòng kiểm tra thông tin đã nhập.' : 'Please check the details you entered.')
            return
          }
          toast.error(isVi ? 'Có lỗi kết nối máy chủ. Vui lòng thử lại sau.' : 'Server connection error. Please try again.')
        },
      }
    )
  }

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] transition-colors duration-500 font-inter pb-20">
      {/* 1. Header Banner */}
      <section className="border-b border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#151C17] py-16 px-4 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{isVi ? 'Trung Tâm Hỗ Trợ & Tiếp Nhận' : 'Support & Inquiry Concierge'}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {isVi ? 'Chúng Tôi Luôn Sẵn Sàng Trợ Giúp Bạn' : 'How May We Assist Your Giving Journey?'}
          </h1>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base sm:text-lg text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {isVi
              ? 'Giải đáp các câu hỏi thường gặp về quyên góp, xuất hóa đơn thuế, đăng ký liên kết đối tác và đường dây hỗ trợ kỹ thuật trực tiếp.'
              : 'Direct answers regarding donations, tax receipts, non-profit partnerships, and 24/7 technical concierge.'}
          </p>
        </div>
      </section>

      {/* 2. 3 Hộp Thông Tin Liên Hệ Trực Tiếp */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <Phone className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? 'Đường Dây Nóng Hỗ Trợ' : 'Hotline & Concierge'}
            </h3>
            <p className="font-mono text-sm font-bold text-[#9F3C16] dark:text-[#FFB59C]">
              +84 (028) 3822 4000
            </p>
            <div className="text-xs text-[#57423B] dark:text-[#A1B0A4] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#3A674F]" />
              <span>{isVi ? 'Thứ 2 - Thứ 6: 08:00 - 18:00' : 'Mon - Fri: 08:00 - 18:00 (GMT+7)'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <Mail className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? 'Hòm Thư Điện Tử' : 'Official Correspondence'}
            </h3>
            <p className="font-mono text-sm font-bold text-[#9F3C16] dark:text-[#FFB59C]">
              contact@rootedtogether.org
            </p>
            <div className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
              {isVi ? 'Tiếp nhận thư từ & hồ sơ dự án 24/7' : 'Intake for proposals & donor receipts 24/7'}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#171D18] dark:text-[#ECF2EA]">
              {isVi ? 'Văn Phòng Điều Phối' : 'Headquarters & Intake'}
            </h3>
            <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
              Tòa Nhà Heritage Tower, 12 Lê Duẩn, Bến Nghé, Quận 1, TP. Hồ Chí Minh
            </p>
          </div>
        </div>
      </section>

      {/* 3. Phần FAQ Tương Tác & Biểu Mẫu Gửi Yêu Cầu */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Cột Trái: Bộ câu hỏi thường gặp FAQ */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
                <HelpCircle className="w-3.5 h-3.5 text-[#224F39]" />
                <span>{isVi ? 'Câu Hỏi Thường Gặp' : 'Knowledge Base'}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                {isVi ? 'Giải Đáp Thắc Mắc Phổ Biến' : 'Frequently Asked Questions'}
              </h2>
            </div>

            {/* Tabs chọn đối tượng */}
            <div className="flex gap-2 text-xs font-semibold uppercase tracking-wider border-b border-[#DEC0B7] dark:border-[#2C362F] pb-2">
              <button
                type="button"
                onClick={() => {
                  setActiveFaqTab('donor')
                  setOpenFaqIndex(0)
                }}
                className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
                  activeFaqTab === 'donor'
                    ? 'bg-[#3A674F] text-white shadow-xs'
                    : 'text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
                }`}
              >
                {isVi ? 'Dành Cho Nhà Hảo Tâm' : 'For Donors'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveFaqTab('ngo')
                  setOpenFaqIndex(0)
                }}
                className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
                  activeFaqTab === 'ngo'
                    ? 'bg-[#3A674F] text-white shadow-xs'
                    : 'text-[#57423B] dark:text-[#A1B0A4] hover:text-[#171D18] dark:hover:text-[#ECF2EA]'
                }`}
              >
                {isVi ? 'Dành Cho Tổ Chức NGO' : 'For NGOs & Partners'}
              </button>
            </div>

            {/* Accordion FAQ */}
            <div className="space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] overflow-hidden transition-all shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 font-serif font-bold text-sm text-[#171D18] dark:text-[#ECF2EA] cursor-pointer"
                    >
                      <span>{isVi ? faq.qVi : faq.qEn}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#3A674F] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-[#57423B] dark:text-[#A1B0A4] leading-relaxed border-t border-[#DEC0B7]/60 dark:border-[#2C362F]/60 pt-3">
                        {isVi ? faq.aVi : faq.aEn}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Cột Phải: Biểu Mẫu Gửi Yêu Cầu Trực Tiếp */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#DEC0B7] dark:border-[#2C362F] bg-[#EFF5ED] dark:bg-[#1A221C] p-6 sm:p-8 shadow-xs space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9F3C16] dark:text-[#FFB59C] uppercase tracking-wider">
                  <MessageSquare className="w-4 h-4" />
                  <span>{isVi ? 'Gửi Tin Nhắn Cho Chúng Tôi' : 'Direct Support Intake'}</span>
                </div>
                <h3 className="font-serif text-xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
                  {isVi ? 'Gửi Yêu Cầu Trợ Giúp' : 'Submit an Inquiry'}
                </h3>
                <p className="text-xs text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
                  {isVi
                    ? 'Bộ phận hỗ trợ sẽ phản hồi chi tiết tới địa chỉ email của bạn trong thời gian sớm nhất.'
                    : 'Our concierge desk will respond to your registered email promptly.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="contact-full-name" className="block text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {isVi ? 'Họ và Tên *' : 'Full Name *'}
                  </label>
                  <input
                    id="contact-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isVi ? 'Nguyễn Văn A' : 'Jane Doe'}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] text-[#171D18] dark:text-[#ECF2EA] rounded-xl focus:border-[#9F3C16] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {isVi ? 'Email Tiếp Nhận *' : 'Email Address *'}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] text-[#171D18] dark:text-[#ECF2EA] rounded-xl focus:border-[#9F3C16] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {isVi ? 'Chủ Đề Yêu Cầu *' : 'Subject *'}
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    value={subject}
                    aria-invalid={subjectError}
                    aria-describedby={subjectError ? 'subject-error' : undefined}
                    onChange={(e) => {
                      setSubject(e.target.value)
                      setSubjectError(e.target.value.trim().length > 250)
                    }}
                    placeholder={isVi ? 'V/v tra cứu biên lai quyên góp...' : 'Regarding donation verification...'}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] text-[#171D18] dark:text-[#ECF2EA] rounded-xl focus:border-[#9F3C16] focus:outline-none"
                  />
                  {subjectError && (
                    <p id="subject-error" role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">
                      {isVi ? 'Tiêu đề không được vượt quá 250 ký tự.' : 'Subject must be 250 characters or fewer.'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold uppercase text-[#57423B] dark:text-[#A1B0A4] mb-1">
                    {isVi ? 'Nội Dung Tin Nhắn *' : 'Your Message *'}
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={isVi ? 'Mô tả chi tiết câu hỏi hoặc vấn đề của bạn...' : 'Describe your query or request in detail...'}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DEC0B7] dark:border-[#3A453C] bg-white dark:bg-[#121713] text-[#171D18] dark:text-[#ECF2EA] rounded-xl focus:border-[#9F3C16] focus:outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-[#9F3C16] hover:bg-[#BF542C] text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Send className="w-4 h-4 text-white" />
                  <span>{isSubmitting ? (isVi ? 'Đang gửi...' : 'Submitting...') : (isVi ? 'Gửi Yêu Cầu Hỗ Trợ' : 'Send Inquiry')}</span>
                </button>
              </form>
            </div>
          </div>

        </div>
      </section>
    </div>
  )
}
