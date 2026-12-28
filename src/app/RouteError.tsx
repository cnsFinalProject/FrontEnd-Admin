// 화면을 그리다 멈췄을 때 · 주인: 진성민
// 07 불러오지 못함 판을 그대로 쓴다. 오류 원문과 토큰은 화면과 로그에 남기지 않는다(AGENTS.md 4).
import { Screen } from '../features/layout/Screen.tsx';
import { ErrorPanel } from '../ui/ErrorPanel.tsx';

export function RouteError() {
  return (
    <div className="route-error">
      <ErrorPanel
        title="화면을 열지 못했어요"
        lines={['잠시 뒤 다시 열어 주세요.', '같은 일이 또 생기면 운영 채널에 알려 주세요.']}
        actionLabel="다시 열기"
        onAction={() => window.location.reload()}
        note={null}
      />
    </div>
  );
}

export function NotFound() {
  return (
    <Screen title="바로바로 운영자">
      <ErrorPanel title="없는 주소예요" lines={['왼쪽 메뉴에서 화면을 골라 주세요.']} note={null} />
    </Screen>
  );
}
