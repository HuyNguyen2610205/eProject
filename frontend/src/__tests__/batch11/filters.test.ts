import { expect, it } from 'vitest'
import { filterCampaigns } from '@/utils/charityCalculations'
import { campaign } from './fixture'

const school = campaign()
const water = campaign({ id: '72', title: 'Water', category: 'Clean Water', status: 'paused',
  subtitle: 'Wells', location: 'Lima', country: 'Peru' })
const rows = [water, school]

it('B11-021 Vietnamese all filter ignores whitespace while preserving order', () => {
  expect(filterCampaigns(rows, { category: 'TẤT CẢ', search: '   ' })).toEqual(rows)
})

it('B11-022 English all categories permits a mixed case status', () => {
  expect(filterCampaigns(rows, { category: 'All', status: 'PAUSED' })).toEqual([water])
})

it('B11-023 category and status are intersected', () => {
  expect(filterCampaigns(rows, { category: 'clean water', status: 'active' })).toEqual([])
})

it('B11-024 title search trims surrounding spaces and folds Vietnamese case', () => {
  expect(filterCampaigns(rows, { search: '  LỚP  ', status: 'all' })).toEqual([school])
})

it('B11-025 subtitle alone can match', () => {
  expect(filterCampaigns(rows, { search: 'mới' })).toEqual([school])
})

it('B11-026 location matches without a country match', () => {
  expect(filterCampaigns(rows, { search: 'HUẾ' })).toEqual([school])
})

it('B11-027 country can match an otherwise unrelated query', () => {
  expect(filterCampaigns(rows, { search: 'peru' })).toEqual([water])
})

it('B11-028 category text participates in free search', () => {
  expect(filterCampaigns(rows, { search: 'educ' })).toEqual([school])
})
