// 계약 상태와 회차 표시 · 주인: 진성민
// 피그마 05 계약(2277:4381), 05b 상환 중(2277:4677), 05c 보내는 중(2277:4979). 이름은 API 명세 초안 「코드 정의」 탭의 화면 표시 그대로다.

import type { StatusTone } from '../ui/theme.ts';
import type { AdminContract, AdminContractDetailResponse, AdminInstallment, AdminRepayment, ContractFilter, ContractStatus, InstallmentStatus } from '../types/lookups.ts';

/** 상환 중과 보내는 중의 색만 피그마에 있다. 나머지 색은 상태 색 규칙(docs/admin.md)에 맞춘 가안이고, sentence 도 05b, 05c 밖은 가안이다 */
const STATUS: Record<ContractStatus, { label: string; tone: StatusTone; sentence: string }> = {
  WAITING_PEER: { label: '연결 대기', tone: 'blue', sentence: '상대가 연결되기를 기다려요' },
  PEER_JOINED: { label: '상대 확인 중', tone: 'blue', sentence: '두 사람이 서로 확인하고 있어요' },
  PEER_CONFIRMED: { label: '상대 확인 중', tone: 'blue', sentence: '두 사람이 서로 확인하고 있어요' },
  NEGOTIATING: { label: '협상 중', tone: 'blue', sentence: '두 사람이 조건을 맞추고 있어요' },
  SIGNING: { label: '서명 대기', tone: 'blue', sentence: '두 사람의 서명을 기다려요' },
  CONCLUDED: { label: '송금 대기', tone: 'blue', sentence: '대여 송금을 기다려요' },
  DISBURSING: { label: '보내는 중', tone: 'blue', sentence: '' },
  REPAYING: { label: '상환 중', tone: 'grn', sentence: '약속한 돈을 갚고 있어요' },
  COMPLETED: { label: '완납', tone: 'grn', sentence: '모두 갚았어요' },
  CANCELLED: { label: '취소됨', tone: 'gry', sentence: '대여 송금이 끝나기 전에 취소됐어요' },
  ENDED: { label: '협상 종료', tone: 'gry', sentence: '체결되기 전에 끝났어요' },
};

/** 모르는 상태가 오면 아는 상태로 바꾸지 않고 받은 값을 그대로 보인다 */
export function contractStatus(status: ContractStatus): { label: string; tone: StatusTone } {
  if (!Object.hasOwn(STATUS, status)) return { label: status, tone: 'gry' };
  const { label, tone } = STATUS[status];
  return { label, tone };
}

/** 상태 고르기 목록. 화면 이름이 같은 두 상태는 누구를 기다리는지로 나눈다 */
export const STATUS_OPTIONS: readonly { value: ContractStatus; label: string }[] = (Object.keys(STATUS) as ContractStatus[]).map((value) => ({
  value,
  label:
    value === 'PEER_JOINED' ? '상대 확인 중(찍은 사람)' : value === 'PEER_CONFIRMED' ? '상대 확인 중(띄운 사람)' : STATUS[value].label,
}));

const INSTALLMENT: Record<InstallmentStatus, { label: string; tone: StatusTone }> = {
  SCHEDULED: { label: '예정', tone: 'gry' },
  PAID: { label: '다 갚음', tone: 'grn' },
  OVERDUE: { label: '연체', tone: 'red' },
};

export function installmentStatus(status: InstallmentStatus): { label: string; tone: StatusTone } {
  return Object.hasOwn(INSTALLMENT, status) ? INSTALLMENT[status] : { label: status, tone: 'gry' };
}

/** 체결 전 버전은 0 이다 */
export function versionText(version: number): string {
  return version === 0 ? '체결 전' : `${version}판`;
}

const METHOD: Record<string, string> = { QR: '대면 계약', INVITE: '비대면 계약' };

export function methodText(method: string | null): string | null {
  return method !== null && Object.hasOwn(METHOD, method) ? METHOD[method] : method;
}

export function openRequestText(contract: Pick<AdminContract, 'openCancelRequest' | 'openChangeRequest'>): string {
  const open = [contract.openCancelRequest && '취소', contract.openChangeRequest && '변경'].filter(Boolean);
  return open.length ? `${open.join(', ')} 요청` : '없음';
}

/** 앞에서부터 차례로 갚았고 나눈 회차가 없을 때만 「1회차까지」라고 말할 수 있다 */
function progress(items: AdminInstallment[]): { strong: string; rest: string } {
  const paid = items.filter((item) => item.status === 'PAID').length;
  if (paid === 0) return { strong: '', rest: '아직 갚은 회차가 없어요' };
  if (items.every((item, i) => item.label === String(i + 1) && (item.status === 'PAID') === i < paid)) {
    return { strong: `${items.length}회차 중 ${paid}회차`, rest: '까지 갚았어요' };
  }
  return { strong: `회차 ${items.length}개 중 ${paid}개`, rest: '를 갚았어요' };
}

/** 제목 아래 한 줄. strong 은 굵게 보인다. 두 글 사이 빈칸도 여기서 넣는다 */
export function contractSummary({ contract, repayment }: AdminContractDetailResponse): { strong: string; rest: string } {
  if (contract.status === 'DISBURSING') {
    // 송금 서비스가 답하지 않은 것을 「도착하지 않았다」로 말하지 않는다
    if (!repayment) return { strong: '대여 송금 상태를 불러오지 못했어요.', rest: ' 도착했는지 아직 알 수 없어요' };
    if (repayment.disbursedAt) return { strong: '', rest: '대여 송금이 도착했어요' };
    return { strong: '대여 송금이 아직 도착하지 않았어요.', rest: repayment.disburseRequestNo ? ' 거래에서 지금 상태를 봐요' : '' };
  }
  if (contract.status === 'REPAYING' && repayment?.installments.length) {
    const overdue = repayment.installments.filter((item) => item.status === 'OVERDUE').length;
    const now = progress(repayment.installments);
    return overdue ? { strong: `연체된 회차가 ${overdue}개 있어요.`, rest: ` ${now.strong}${now.rest}` } : now;
  }
  return { strong: '', rest: Object.hasOwn(STATUS, contract.status) ? STATUS[contract.status].sentence : '' };
}

/** 송금 없이 끝난 상태. 「아직」이라고 말하지 않는다 */
export function isClosed(status: ContractStatus): boolean {
  return status === 'CANCELLED' || status === 'ENDED';
}

export type DisburseView = { label: string; tone: StatusTone; time: string | null; note: string };

/** 대여 송금 한 줄. 도착은 trade 가 확정한 시각이 있을 때만 말한다(F-ADM-04) */
export function disburseView(status: ContractStatus, repayment: AdminRepayment): DisburseView {
  if (repayment.disbursedAt) return { label: '도착', tone: 'grn', time: repayment.disbursedAt, note: '' };
  if (isClosed(status)) {
    return repayment.disburseRequestNo
      ? { label: '도착 안 함', tone: 'gry', time: null, note: '상태는 거래에서 봐요' }
      : { label: '보내지 않음', tone: 'gry', time: null, note: '보낸 돈 없이 끝났어요' };
  }
  if (repayment.disburseRequestNo) return { label: '도착 전', tone: 'blue', time: null, note: '상태는 거래에서 봐요' };
  if (status === 'DISBURSING') return { label: '도착 전', tone: 'blue', time: null, note: '요청번호를 받지 못했어요' };
  if (status === 'REPAYING' || status === 'COMPLETED') return { label: '확인 필요', tone: 'gry', time: null, note: '송금 완료 시각을 받지 못했어요' };
  return { label: '보내기 전', tone: 'gry', time: null, note: '아직 보낸 돈이 없어요' };
}

/** 회차가 빈 목록일 때. 송금이 도착했거나 상환이 시작됐는데 비어 있으면 「송금이 끝나면 생겨요」라고 말하지 않는다 */
export function noInstallments(status: ContractStatus, repayment: AdminRepayment): { title: string; line: string; missing: boolean } {
  if (repayment.disbursedAt) {
    return { title: '회차를 받지 못했어요', line: '대여 송금은 도착했는데 회차가 비어 있어요. 잠시 뒤 다시 불러와 주세요.', missing: true };
  }
  if (status === 'REPAYING' || status === 'COMPLETED') {
    return { title: '회차를 받지 못했어요', line: '상환이 시작된 계약인데 회차가 비어 있어요. 잠시 뒤 다시 불러와 주세요.', missing: true };
  }
  if (isClosed(status)) return { title: '회차가 없어요', line: '대여 송금이 도착하기 전에 끝난 계약이에요.', missing: false };
  return { title: '아직 회차가 없어요', line: '대여 송금이 끝나면 회차가 생겨요.', missing: false };
}

/** 회차 수는 송금이 끝나야 온다 */
export function splitText(repayment: AdminRepayment | null): string {
  const count = repayment?.installments.length ?? 0;
  if (count === 0) return '';
  return count === 1 ? '한 번에 갚기' : `${count}번에 나눠 갚기`;
}

/** 목록 제목. 문서번호로 찾은 때는 「검색 결과」 */
export function listTitle(filter: ContractFilter): string {
  if (filter.contractNo) return '검색 결과';
  return filter.status ? `${contractStatus(filter.status).label} 계약` : '계약';
}
