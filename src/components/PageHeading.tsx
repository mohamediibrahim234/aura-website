import Reveal from './Reveal';

export default function PageHeading({
  eyebrow,
  title,
  sub,
  className = '',
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  className?: string;
}) {
  return (
    <div className={`pb-12 pt-36 md:pb-16 md:pt-44 ${className}`}>
      {eyebrow ? (
        <Reveal>
          <p className="eyebrow mb-6">{eyebrow}</p>
        </Reveal>
      ) : null}
      <Reveal delay={0.05}>
        <h1 className="display text-[14vw] text-bone sm:text-[10vw] md:text-[6.2vw] lg:text-[5.2rem]">
          {title}
        </h1>
      </Reveal>
      {sub ? (
        <Reveal delay={0.1}>
          <p className="mt-6 max-w-lg text-[14px] leading-relaxed text-bone-dim md:text-[15px]">
            {sub}
          </p>
        </Reveal>
      ) : null}
    </div>
  );
}
