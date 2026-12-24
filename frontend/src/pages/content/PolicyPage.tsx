import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'

const documents = {
  terms: {
    vi: [
      ['Tài khoản của bạn', 'Dùng địa chỉ email bạn có thể truy cập để xác minh tài khoản. Giữ kín mật khẩu và đăng xuất khi dùng xong thiết bị chung.'],
      ['Quyên góp', 'Hãy kiểm tra tên chiến dịch, số tiền và hình thức đóng góp trước khi xác nhận. Phiên bản dùng thử mô phỏng thanh toán. Chỉ nhập thông tin thẻ thử nghiệm. Biên nhận trong bản dùng thử chỉ để đối chiếu giao dịch mô phỏng.'],
      ['Tham gia chương trình', 'Bạn cần đăng nhập để đăng ký tình nguyện. Ban điều phối sẽ xem xét yêu cầu. Bạn có thể theo dõi trạng thái trong hồ sơ.'],
      ['Sử dụng dịch vụ', 'Cung cấp thông tin chính xác và chỉ gửi thông tin mà bạn có quyền chia sẻ. Nếu phát hiện nhầm lẫn trong tài khoản hoặc giao dịch, hãy liên hệ với ban điều phối.'],
    ],
    en: [
      ['Your account', 'Use an email address you can access to verify your account. Keep your password private and sign out on shared devices.'],
      ['Donations', 'Check the campaign, amount and donation frequency before confirming. This demonstration uses simulated payments. Use test card details only. Receipts in this version document simulated donations.'],
      ['Joining programmes', 'Sign in to apply as a volunteer. Coordinators review applications. You can check your application status in your profile.'],
      ['Using the service', 'Provide accurate details and only share information you have permission to submit. Contact the coordinators if you notice a mistake in your account or a transaction.'],
    ],
  },
  privacy: {
    vi: [
      ['Thông tin tài khoản', 'Họ tên và email được dùng để tạo hồ sơ, xác minh tài khoản và khôi phục mật khẩu. Bạn có thể cập nhật thông tin liên hệ trong hồ sơ.'],
      ['Quyên góp và tra cứu', 'Hệ thống lưu chiến dịch, số tiền, mã giao dịch và thông tin người đóng góp để lập lịch sử và gửi biên nhận. Người có liên kết tra cứu có thể xem thông tin giao dịch công khai. Hãy giữ kín liên kết này.'],
      ['Liên hệ và tình nguyện', 'Ban điều phối dùng thông tin liên hệ, câu hỏi và nội dung đăng ký mà bạn gửi để phản hồi và xử lý yêu cầu.'],
      ['Trình duyệt và phiên đăng nhập', 'Trình duyệt lưu lựa chọn ngôn ngữ. Cookie giúp duy trì phiên đăng nhập. Bật “Ghi nhớ tôi” cho phép duy trì phiên sau khi đóng trình duyệt. Hãy đăng xuất trên thiết bị dùng chung.'],
      ['Yêu cầu về dữ liệu', 'Bạn có thể liên hệ với ban điều phối nếu cần trợ giúp về thông tin cá nhân. Không gửi mật khẩu hoặc mã tra cứu trong biểu mẫu hỗ trợ.'],
    ],
    en: [
      ['Account information', 'Your name and email help us create your profile, verify your account and handle password resets. You can update contact details in your profile.'],
      ['Donations and tracking', 'We record the campaign, amount, transaction code and donor details for your history and receipts. Anyone with your tracking link can view the public transaction details. Keep the link private.'],
      ['Enquiries and volunteering', 'Coordinators use your contact information, questions and application details to respond and process your requests.'],
      ['Browser and session data', 'Your browser stores your language choice. Cookies maintain your session. Selecting “Remember me” lets your session continue after you close the browser. Sign out on shared devices.'],
      ['Data enquiries', 'Contact the coordinators for help with your personal information. Keep passwords and tracking tokens out of support messages.'],
    ],
  },
}

export default function PolicyPage({ kind }: { kind: keyof typeof documents }) {
  const { t, i18n } = useTranslation('pages')
  const lang = i18n.language.startsWith('vi') ? 'vi' : 'en'
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-6 py-14 text-ink dark:text-cream">
      <header>
        <p className="text-sm font-semibold text-forest dark:text-leaf">
          Rooted Together · {lang === 'vi' ? 'Phiên bản dùng thử' : 'Demo version'}
        </p>
        <h1 className="mt-3 font-serif text-4xl font-bold">{t(`routeTitles.${kind}`)}</h1>
      </header>
      {documents[kind][lang].map(([title, body]) => (
        <section key={title}>
          <h2 className="mb-2 text-xl font-semibold">{title}</h2>
          <p className="leading-7">{body}</p>
        </section>
      ))}
      <Link to={ROUTES.CONTACT} className="font-semibold underline underline-offset-4">
        {lang === 'vi' ? 'Liên hệ ban điều phối' : 'Contact the coordinators'}
      </Link>
    </article>
  )
}
