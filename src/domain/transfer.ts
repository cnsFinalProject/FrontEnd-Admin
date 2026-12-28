// 거래 상태와 실패 이유 표시 · 주인: 진성민
// 피그마 06 거래(2277:5234), 06b 확인 중(2277:5445), 06c 실패(2277:5670). 상태 이름은 API 명세 초안 「코드 정의」 탭의 화면 표시 그대로다.
// 06b, 06c 에 없는 상태와 실패 이유의 문장은 가안이다.

import type { StatusTone } from '../ui/theme.ts';
import type { AdminTransfer, TransferKind, TransferStatus } from '../types/lookups.ts';

const KIND: Record<TransferKind, { label: string; again: string }> = {
  DISBURSE: { label: '대여 송금', again: '다시 보내면 돼요' },
  REPAY: { label: '갚기', again: '다시 갚으면 돼요' },
};

const known = <T>(map: Record<string, T>, key: string): T | undefined => (Object.hasOwn(map, key) ? map[key] : undefined);

export function kindText(kind: TransferKind): string {
  return known(KIND, kind)?.label ?? kind;
}

const STATUS: Record<TransferStatus, { label: string; tone: StatusTone }> = {
  REQUESTED: { label: '처리 중', tone: 'blue' },
  CONFIRMING: { label: '확인 중', tone: 'blue' },
  COMPLETED: { label: '완료', tone: 'grn' },
  FAILED: { label: '실패', tone: 'red' },
};

/** before 는 다시 하기 전에 할 일. 회원이 스스로 다시 할 수 있을 때만 있다 */
type Failure = { reason: string; headline: string; before?: string };

/** 「코드 정의」 탭의 실패 코드. DEPOSIT_REJECTED_RETURNED 만 돈이 나갔다가 돌아온 것이다 */
const RETURNED = 'DEPOSIT_REJECTED_RETURNED';
const FAILURE: Record<string, Failure> = {
  INSUFFICIENT_BALANCE: { reason: '잔액 부족', headline: '잔액이 모자라 보내지 못했어요', before: '잔액을 채우고 앱에서' },
  DAILY_LIMIT_EXCEEDED: { reason: '하루 한도 초과', headline: '하루에 보낼 수 있는 돈을 넘었어요', before: '다음 날 앱에서' },
  BANK_MAINTENANCE: { reason: '은행 점검', headline: '은행 점검이라 보내지 못했어요', before: '점검이 끝나면 앱에서' },
  ACCOUNT_SUSPENDED: { reason: '정지된 계좌', headline: '정지된 계좌라 보내지 못했어요' },
  ACCOUNT_CLOSED: { reason: '해지된 계좌', headline: '해지된 계좌라 보내지 못했어요' },
  SAME_ACCOUNT: { reason: '같은 계좌', headline: '보내는 계좌와 받는 계좌가 같아요' },
  [RETURNED]: { reason: '입금 거절, 돌려줌', headline: '받는 계좌에 넣지 못해 돌려줬어요' },
};

/** 요청한 때부터 조회한 때까지. 1분이 안 됐거나 시계가 어긋나면 빈 글 */
export function elapsedText(requestedAt: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(requestedAt)) / 60_000);
  if (!(minutes >= 1)) return '';
  if (minutes < 60) return `${minutes}분째`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간째`;
  return `${Math.floor(minutes / (24 * 60))}일째`;
}

export type TransferView = {
  label: string;
  tone: StatusTone;
  /** 제목 아래, 구분과 금액 뒤에 붙는 말 */
  summary: string;
  headline: string;
  lines: string[];
  /** 실패가 아니면 null */
  failure: string | null;
};

/** 모르는 상태나 실패 이유가 오면 아는 것으로 바꾸거나 「빠져나간 돈은 없어요」라고 말하지 않는다 */
export function transferView({ status, kind, failureCode, requestedAt }: AdminTransfer, now: number): TransferView {
  const base = { ...(known(STATUS, status) ?? { label: status, tone: 'gry' as const }), failure: failureCode };
  switch (status) {
    case 'REQUESTED':
      return { ...base, summary: '보내고 있어요', headline: '돈을 보내고 있어요', lines: ['은행 점검을 기다릴 때도 이 상태예요.'] };
    case 'CONFIRMING':
      // 「코드 정의」 30행: 앱에는 반환 보류(RETURN_HELD)도 CONFIRMING 으로 준다. 관리자 응답(API-ADM-05)이 무엇을 주는지는 정해져 있지 않다(3.8.2).
      // 반환 보류는 은행이 이미 거절했고 저절로 다시 하지 않으므로, 피그마 06b 의 「은행 답을 기다려요」, 「1분마다 저절로」를 단정하지 않는다
      return {
        ...base,
        summary: `${elapsedText(requestedAt, now)} 확인 중이에요`.trim(),
        headline: '실패가 아니에요. 아직 끝나지 않았어요',
        lines: ['은행 답을 기다리거나 반환 보류일 수 있어요. 반환 보류는 이상 건에서 확인해요.'],
      };
    case 'COMPLETED':
      return { ...base, summary: '돈이 도착했어요', headline: '돈이 도착했어요', lines: [] };
    case 'FAILED': {
      const found = failureCode === null ? undefined : known(FAILURE, failureCode);
      if (!found) {
        return {
          ...base,
          summary: '돈을 보내지 못했어요',
          headline: '돈을 보내지 못했어요',
          lines: [failureCode === null ? '실패 이유를 받지 못했어요.' : '이 화면이 아직 모르는 이유라 받은 값을 그대로 보여요.'],
          failure: failureCode ?? '받지 못함',
        };
      }
      const again = known(KIND, kind)?.again ?? '다시 하면 돼요';
      return {
        ...base,
        summary: failureCode === RETURNED ? '보낸 사람 주계좌로 돌려줬어요' : '빠져나간 돈은 없어요',
        headline: found.headline,
        lines: found.before ? [`운영자가 할 일은 없어요. ${found.before} ${again}.`] : failureCode === RETURNED ? ['돈은 보낸 사람 주계좌로 돌아갔어요.'] : [],
        failure: found.reason,
      };
    }
    default:
      return { ...base, summary: '상태를 알 수 없어요', headline: '이 화면이 아직 모르는 상태예요', lines: ['받은 값을 그대로 보여요.'] };
  }
}
