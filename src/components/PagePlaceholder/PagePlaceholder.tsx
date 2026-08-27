import { ArrowRight } from '@phosphor-icons/react';

export function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="placeholder-page">
      <div className="section-heading">
        <span className="section-index">准备区</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="empty-state">
        <div className="empty-rail" />
        <div>
          <strong>这里还没有内容</strong>
          <p>下一阶段会接入真实本地数据和完整操作。</p>
          <button className="text-button">查看开发范围 <ArrowRight size={16} /></button>
        </div>
      </div>
    </section>
  );
}
