import { Link, useLocation } from 'react-router-dom';
import { withDemoMode } from '../data/backendHealth';
import { useLanguage } from '../state/LanguageContext';

export function HomePage() {
  const { search } = useLocation();
  const { language } = useLanguage();

  const content =
    language === 'vi'
      ? {
          title: 'Trang chủ đang được cập nhật',
          description:
            'Nội dung của trang chủ vẫn đang trong quá trình hoàn thiện. Bạn có thể chuyển sang tab Learning để xem các module, Knowledge, Quiz và Interview hiện có.',
          action: 'Đi tới Learning',
        }
      : {
          title: 'Home page is being updated',
          description:
            'The home page is still being completed. You can continue to the Learning tab to explore the available modules, Knowledge, Quiz, and Interview.',
          action: 'Go to Learning',
        };

  return (
    <main className="home-page" aria-label="Home page">
      <section className="home-placeholder">
        <span className="home-placeholder__eyebrow">Learning Platform</span>
        <h1>{content.title}</h1>
        <p>{content.description}</p>
        <Link className="home-placeholder__action" to={withDemoMode('/learning', search)}>
          {content.action}
        </Link>
      </section>
    </main>
  );
}
