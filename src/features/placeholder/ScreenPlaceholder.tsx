// 화면 자리 표시 · 주인: 진성민
// 4.7.1 은 주소와 메뉴만 만든다. 화면마다 만들 WBS, 피그마 프레임, 부를 API 를 적어 두고 각 WBS 에서 바꾼다.
import type { MenuItem } from '../../domain/menu.ts';
import { figmaUrl } from '../../domain/menu.ts';
import { Screen } from '../layout/Screen.tsx';
import './ScreenPlaceholder.css';

export function ScreenPlaceholder({ item }: { item: MenuItem }) {
  return (
    <Screen title={item.label}>
      <section className="placeholder" aria-labelledby={`placeholder-${item.key}`}>
        <p className="placeholder__eyebrow">화면 {item.screen}</p>
        <h2 className="placeholder__title" id={`placeholder-${item.key}`}>
          {item.label} 화면은 WBS {item.wbs}에서 만들어요
        </h2>
        <dl className="placeholder__facts">
          <div>
            <dt>피그마</dt>
            <dd>
              <a href={figmaUrl(item.figmaNode)} target="_blank" rel="noreferrer">
                1219 ADMIN {item.screen} ({item.figmaNode})
              </a>
            </dd>
          </div>
          <div>
            <dt>API</dt>
            <dd>{item.apis.join(', ')}</dd>
          </div>
          <div>
            <dt>기능명세</dt>
            <dd>{item.features.join(', ')}</dd>
          </div>
        </dl>
      </section>
    </Screen>
  );
}
