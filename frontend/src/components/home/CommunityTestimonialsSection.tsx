import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function CommunityTestimonialsSection() {
  const { t } = useTranslation('home')

  const testimonials = [
    {
      quote: t('community.quote1', {
        defaultValue: 'The new learning center gave my daughter a place to dream—and the tools to make it real.',
      }),
      author: t('community.author1', { defaultValue: 'Amara, Kenya' }),
      bgColor: 'bg-sage dark:bg-[#1A231E]',
    },
    {
      quote: t('community.quote2', {
        defaultValue: 'I came to volunteer for a weekend. I stayed because I found a community.',
      }),
      author: t('community.author2', { defaultValue: 'Daniel, volunteer' }),
      bgColor: 'bg-[#f3e7d9] dark:bg-[#231E18]',
    },
    {
      quote: t('community.quote3', {
        defaultValue: 'Every contribution becomes something tangible: a meal, a lesson, a new beginning.',
      }),
      author: t('community.author3', { defaultValue: 'Priya, monthly donor' }),
      bgColor: 'bg-sage dark:bg-[#1A231E]',
    },
  ]

  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-24 font-sans">
      <div className="flex items-end justify-between mb-12">
        <div>
          <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
            {t('community.eyebrow', { defaultValue: 'From the community' })}
          </p>
          <h2 className="serif text-3xl sm:text-4xl mt-3 text-ink dark:text-cream">
            {t('community.title', { defaultValue: 'Real people. Real change.' })}
          </h2>
        </div>
        <span className="serif text-5xl text-earth select-none leading-none">“</span>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {testimonials.map((item, idx) => (
          <figure
            key={idx}
            className={`rounded-2xl ${item.bgColor} p-7 flex flex-col justify-between shadow-xs border border-sage/60 dark:border-white/5 transition-all hover:shadow-md`}
          >
            <div>
              <div className="flex gap-1 text-earth">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <blockquote className="serif text-xl leading-8 mt-5 text-ink dark:text-cream">
                “{item.quote}”
              </blockquote>
            </div>
            <figcaption className="mt-7 text-sm font-semibold text-ink/75 dark:text-cream/75">
              — {item.author}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
