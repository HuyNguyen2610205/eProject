// Only localize the original sample copy. Preserve edits made in the campaign editor.
type Story = { vi: string[]; en: string[]; original: string; placeholder?: string }
const stories: Record<string, Story> = {
  'a-classroom-for-every-child': {
    original: 'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn số cho học sinh vùng cao.',
    placeholder: 'abc',
    vi: [
      'Giúp học sinh vùng cao có lớp học vững chãi và thư viện số ngay tại trường.',
      'Một ngày mưa ở vùng cao, điều các em cần để tiếp tục bài học đôi khi rất giản dị. Đó là một mái lớp không dột, một chỗ ngồi khô ráo và một cuốn sách có thể mở ra ngay trước mắt.',
      'Chiến dịch hướng đến việc xây dựng phòng học kiên cố và trang bị thư viện số cho các điểm trường vùng cao. Với nguồn học liệu ngay tại trường, thầy cô có thể minh họa bài giảng bằng hình ảnh, còn các em có thể tìm đọc thêm về điều vừa học, từ vòng đời của một hạt giống đến những vì sao trên bầu trời.',
    ],
    en: [
      'Help equip highland schools with sturdy classrooms and digital libraries.',
      'On a rainy morning in the highlands, a lesson can depend on a few simple things. A roof that keeps the rain out. A dry place to sit. A book within reach.',
      'Your gift helps build sturdy classrooms and equip school libraries with digital resources. Teachers can bring a lesson to life with pictures, and children can follow a question beyond the end of class. How does a seed become a tree? What makes the stars shine? With a library at school, they have a place to start looking for answers.',
    ],
  },
  'good-food-strong-futures': {
    original: 'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sạch tự cung tự cấp cho các điểm trường bán trú.',
    vi: [
      'Góp phần chuẩn bị bữa trưa đủ chất và vun trồng vườn rau tại các trường bán trú.',
      'Với những em ở lại trường buổi trưa, bữa ăn tại bếp bán trú là khoảng nghỉ giữa hai buổi học. Một bát canh có rau tươi, một phần cơm đủ chất giúp các em có sức cho giờ học và giờ chơi buổi chiều.',
      'Bạn có thể góp vào bữa ăn hôm nay và cả những vụ rau sau. Chiến dịch hỗ trợ nhà trường chuẩn bị bữa trưa, đồng thời phát triển vườn rau ngay cạnh lớp học. Từ lúc gieo hạt đến khi hái rau mang vào bếp, các em có dịp tìm hiểu cách chăm sóc những loại cây quen thuộc trong bữa cơm của mình.',
    ],
    en: [
      'Support nutritious lunches and vegetable gardens at schools where children stay for the day.',
      'For children who spend the whole day at school, lunch bridges a morning of lessons and an afternoon of learning and play. A bowl of soup with fresh greens can be a welcome part of that break.',
      'Your donation supports school lunches and helps schools grow vegetables for their kitchens. A garden beside the classroom gives children a chance to sow seeds, tend the plants and see how the leaves they picked in the morning become part of a meal they share.',
    ],
  },
  'a-place-to-put-down-roots': {
    original: 'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào dân tộc thiểu số.',
    vi: [
      'Hỗ trợ học nghề và nguồn vốn nhỏ để các gia đình phát triển sinh kế tại quê nhà.',
      'Học được một nghề là bước đầu. Để nhận đơn hàng đầu tiên, người thợ còn cần dụng cụ, nguyên liệu và thời gian thực hành. Với một gia đình có ít vốn, ngay cả chi phí cho mẻ hàng đầu tiên cũng có thể khiến kế hoạch phải gác lại.',
      'Chiến dịch kết hợp đào tạo nghề truyền thống với hỗ trợ vốn nhỏ cho các gia đình dân tộc thiểu số. Khoản đóng góp của bạn giúp người học có điều kiện thực hành, chuẩn bị vật liệu và bắt đầu làm ra sản phẩm để bán. Mục tiêu là để mỗi gia đình có thêm lựa chọn kiếm sống ngay tại quê mình.',
    ],
    en: [
      'Help families learn a traditional craft and cover the first costs of earning a living close to home.',
      'Learning a craft is one step. Taking a first order also calls for tools, materials and time to practise. For a family with little money to spare, the cost of that first batch can put a promising plan on hold.',
      'This campaign pairs training in traditional crafts with access to small amounts of capital for families from ethnic minority communities. Your support helps new artisans practise their skills, buy supplies and make their first products for sale. The aim is to give families more ways to earn a living close to home.',
    ],
  },
  'clean-water-turkana': {
    original: 'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt mát lành cho các bản làng khô hạn.',
    vi: [
      'Cùng các cộng đồng ở Turkana đưa nước về gần nhà hơn bằng giếng khoan và máy bơm năng lượng mặt trời.',
      'Khi nguồn nước ở xa, mỗi can nước dùng để nấu cơm, rửa tay hay giặt giũ đều bắt đầu bằng một chuyến đi. Vào mùa khô ở Turkana, việc tìm đủ nước cho cả nhà có thể chiếm phần lớn thời gian trong ngày.',
      'Chiến dịch gây quỹ để khoan giếng và lắp máy bơm chạy bằng năng lượng mặt trời. Nắng ban ngày cung cấp điện để đưa nước ngầm lên mặt đất. Một điểm lấy nước gần nơi ở hơn có thể giúp các gia đình bớt thời gian đi lại và chủ động hơn trong sinh hoạt hằng ngày.',
    ],
    en: [
      'Bring water closer to homes in Turkana with boreholes and solar-powered pumps.',
      'When the nearest water source is far away, every container of water for cooking, washing or cleaning starts with a journey. During the dry season in Turkana, collecting enough for a household can take up much of the day.',
      'Your contribution helps fund boreholes and solar-powered pumps. The pumps use sunlight to bring groundwater to the surface, putting a collection point closer to the homes it serves. A shorter trip for water can give families more time for school, work and rest.',
    ],
  },
  'neonatal-clinics-oaxaca': {
    original: 'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tim bẩm sinh và thuốc men đến tận các thôn bản vùng sâu.',
    vi: [
      'Đưa dịch vụ khám thai và sàng lọc cho trẻ sơ sinh đến gần các gia đình vùng cao Oaxaca.',
      'Ở vùng cao Oaxaca, một lần đi khám thai có thể đòi hỏi cả gia đình thu xếp phương tiện, nghỉ làm và tìm người trông con. Sau khi em bé chào đời, việc đi xa để tái khám lại càng khó khăn.',
      'Chiến dịch hỗ trợ các chuyến xe y tế lưu động đến những cộng đồng xa cơ sở khám chữa bệnh. Khoản đóng góp của bạn giúp trang bị máy siêu âm, dụng cụ sàng lọc tim bẩm sinh cho trẻ sơ sinh và thuốc thiết yếu để nhân viên y tế có thể thăm khám ngay tại địa phương.',
    ],
    en: [
      'Bring prenatal visits and newborn screening closer to families in the highlands of Oaxaca.',
      'In the highlands of Oaxaca, a prenatal visit can mean arranging transport, taking time away from work and finding someone to care for older children. Once a baby arrives, the same journey can be even harder.',
      'Your gift helps bring mobile clinics to communities far from a health centre. It supports equipment for prenatal ultrasounds and newborn heart screening, along with essential medicines. Visiting health teams can then offer families a chance to have a checkup and ask questions close to home.',
    ],
  },
  'agroforestry-rainforest-guardians': {
    original: 'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và hỗ trợ đồng bào canh tác bền vững.',
    vi: [
      'Hỗ trợ cộng đồng bản địa trồng cây rừng xen cây nông nghiệp để phục hồi vùng đệm rừng đầu nguồn.',
      'Ở nơi nương rẫy tiếp giáp với rừng, người trồng cây phải tính đến cả vụ thu hoạch trước mắt và những mùa mưa về sau. Khi đất thiếu tán cây che phủ, mưa lớn dễ cuốn đi lớp đất mặt mà cây trồng cần để phát triển.',
      'Chiến dịch hỗ trợ cộng đồng bản địa phục hồi vùng đệm rừng đầu nguồn bằng cách trồng xen cây bản địa với cây nông nghiệp ưa bóng. Đóng góp của bạn giúp chuẩn bị cây giống và chăm sóc những lứa cây đầu tiên. Khi tán cây dần khép lại, các hộ gia đình vẫn có thể thu hoạch hoa màu bên dưới.',
    ],
    en: [
      'Support Indigenous growers restoring forest edges with native trees and shade-grown crops.',
      'Where farmland meets rainforest, growers have to plan for the next harvest and the rainy seasons that follow. On exposed slopes, heavy rain can wash away the topsoil that crops depend on.',
      'This campaign supports Indigenous communities planting native trees alongside crops that grow in shade. Your gift helps growers raise seedlings and care for young trees along the forest edge. As the canopy fills in, families can keep harvesting crops beneath it while tree roots help hold the soil in place.',
    ],
  },
  'demo-1112': {
    original: 'demo',
    placeholder: 'demo',
    vi: [
      'Chiến dịch mẫu để trải nghiệm quy trình ủng hộ giáo dục.',
      'Đây là chiến dịch minh họa dành cho người dùng thử Rooted Together. Bạn có thể xem mục tiêu gây quỹ, theo dõi thanh tiến độ và thử chọn một mức đóng góp.',
      'Vui lòng chỉ sử dụng dữ liệu thử nghiệm và không chuyển tiền thật cho chiến dịch mẫu này.',
    ],
    en: [
      'Explore a sample school reading corner project and see how a fundraising campaign works.',
      'Imagine a corner of a classroom with a low bookshelf, a few cushions and a collection of stories chosen by the children. During a break, one child can curl up with a favourite book while another reads aloud to a friend. This sample campaign shows how a school might raise funds for books, shelving and a comfortable place to read.',
      'Try choosing a gift amount and exploring the donation steps on Rooted Together. This is a demonstration only. Please use test information and do not send real money.',
    ],
  },
}

export function campaignCopy(slug: string, description: string, summary: string, language: string) {
  const entry = stories[slug]
  if (!entry || !language) return null
  const current = description.trim().replace(/\r\n/g, '\n')
  if (current !== entry.original && current !== entry.en.slice(1).join('\n\n')) return null
  const [intro, ...paragraphs] = language.startsWith('vi') ? entry.vi : entry.en
  return {
    subtitle: summary.trim() && summary.trim() !== entry.placeholder && summary.trim() !== entry.en[0] ? summary : intro,
    story: paragraphs.join('\n\n'),
  }
}
