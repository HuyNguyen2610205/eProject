import { expect, it } from 'vitest'
import { calculateEstimatedImpact as impact } from '@/utils/charityCalculations'

it('B11-029 no donation makes no quantified promise', () => {
  expect(impact(0, 'Education', 'en')).not.toMatch(/\d/)
  expect(impact(-5, 'Giáo dục')).toContain('tiền tuyến')
})

it('B11-030 clean water at thirty changes from emergency supplies to filtration', () => {
  expect(impact(29.99, 'Clean Water', 'en-US')).toContain('3 months')
  expect(impact(30, 'Nước sạch')).toContain('2 hộ gia đình')
})

it('B11-031 community water infrastructure scales at seventy five and two hundred', () => {
  expect(impact(75, 'Clean Water', 'en')).toContain('12 school children')
  expect(impact(200, 'Nước sạch')).toContain('450')
})

it('B11-032 healthcare separates neonatal supplies and diagnostics', () => {
  expect(impact(10, 'Y tế & Sức khỏe')).toContain('5 trẻ sơ sinh')
  expect(impact(30, 'Healthcare', 'en')).toContain('3 remote patients')
})

it('B11-033 medical outreach replaces surgery at two hundred', () => {
  expect(impact(199.99, 'Healthcare', 'en')).toContain('cataract')
  expect(impact(200, 'Y tế & Sức khỏe')).toContain('40 thai phụ')
})

it('B11-034 nutrition support distinguishes sachets and school meals', () => {
  expect(impact(20, 'Child Nutrition', 'en')).toContain('45 ready-to-use')
  expect(impact(50, 'Dinh dưỡng trẻ em')).toContain('4 em học sinh')
})

it('B11-035 community gardens follow infant monitoring at higher pledges', () => {
  expect(impact(75, 'Child Nutrition', 'en')).toContain('8 infants')
  expect(impact(200, 'Dinh dưỡng trẻ em')).toContain('15 gia đình')
})

it('B11-036 education progresses from personal supplies to shared equipment', () => {
  expect(impact(20, 'Education', 'en')).toContain('3 students')
  expect(impact(30, 'Giáo dục')).toContain('đèn học')
  expect(impact(75, 'Education', 'en')).toContain('scholarship')
  expect(impact(200, 'Giáo dục')).toContain('2 máy tính bảng')
})

it('B11-037 crisis relief promises appropriate supplies at each tier', () => {
  expect(impact(10, 'Cứu trợ khẩn cấp')).toContain('chăn giữ nhiệt')
  expect(impact(30, 'Crisis Relief', 'en')).toContain('first-aid')
  expect(impact(75, 'Crisis Relief', 'en')).toContain('shelter')
  expect(impact(200, 'Cứu trợ khẩn cấp')).toContain('1 tấn')
})

it('B11-038 climate funding moves from planting to habitat restoration', () => {
  const category = 'Climate & Agriculture'
  expect(impact(5, category, 'en')).toContain('25 drought')
  expect(impact(30, category)).toContain('tưới nhỏ giọt')
  expect(impact(75, category, 'en')).toContain('beekeeping')
  expect(impact(200, category)).toContain('1 héc-ta')
})
