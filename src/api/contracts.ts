// 계약 조회 · 주인: 진성민
// API-ADM-04 계약 조회, API-ADM-12 계약 상세 조회(API 명세 초안 v0.6.67). F-ADM-04, F-ADM-07.
// 부를 때마다 서버에 조회 기록이 한 줄 남는다(「더 보기」도 한 줄). 화면은 lib/auditedLookup.ts 로 부른다.
// 문서번호와 계약 번호는 여기서 요청을 만들 때만 쓰고 브라우저 주소에 넣거나 콘솔에 적지 않는다.

import { isDay, isUtcTime } from '../lib/day.ts';
import type {
  AdminContract, AdminContractDetailResponse, AdminContractListResponse, AdminContractSummary, AdminInstallment, AdminRepayment, ContractFilter,
} from '../types/lookups.ts';
import { apiError, request } from './client.ts';
import { USE_MOCK } from './config.ts';
import { mockCall } from './mock/index.ts';

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const orNull = (check: (value: unknown) => boolean) => (value: unknown) => value === null || check(value);

/**
 * 명세는 값이 없어도 필드를 빼지 않고 null 로 준다. 빠진 필드를 null 로 읽으면 「합의 전」, 「아직 안 끝남」처럼
 * 다른 뜻으로 보이므로 실패로 본다. 상태는 글자인지만 보고 모르는 상태는 받은 값 그대로 보인다(domain/contract.ts)
 */
function isSummary(value: unknown): value is AdminContractSummary {
  return (
    isObject(value) &&
    isCount(value.contractId) &&
    orNull(isText)(value.contractNo) &&
    isText(value.status) &&
    isCount(value.version) &&
    orNull(isCount)(value.amount) &&
    isUtcTime(value.createdAt) &&
    [value.concludedAt, value.endedAt].every(orNull(isUtcTime))
  );
}

/** 당사자. 객체가 null 이면 상대가 아직 없는 것, 이름만 null 이면 이름을 받지 못한 것 */
const isParty = orNull((value) => isObject(value) && orNull((name) => typeof name === 'string')(value.nameMasked));

function isContract(value: unknown): value is AdminContract {
  if (!isSummary(value)) return false;
  const v = value as unknown as Fields;
  return (
    orNull(isText)(v.connectMethod) &&
    isParty(v.lender) &&
    isParty(v.borrower) &&
    orNull(isUtcTime)(v.disbursingAt) &&
    typeof v.openCancelRequest === 'boolean' &&
    typeof v.openChangeRequest === 'boolean'
  );
}

function isInstallment(value: unknown): value is AdminInstallment {
  return (
    isObject(value) &&
    isText(value.label) &&
    isDay(value.dueDate) &&
    isCount(value.amount) &&
    orNull(isUtcTime)(value.paidAt) &&
    isText(value.status) &&
    orNull(isText)(value.requestNo)
  );
}

function isRepayment(value: unknown): value is AdminRepayment {
  return (
    isObject(value) &&
    [value.principal, value.paid, value.remaining].every(orNull(isCount)) &&
    orNull(isUtcTime)(value.disbursedAt) &&
    orNull(isText)(value.disburseRequestNo) &&
    Array.isArray(value.installments) &&
    value.installments.every(isInstallment)
  );
}

/**
 * 문서번호로 찾은 줄이 그 계약인지. 응답의 번호는 늘 처음 번호라, L-20261008-0009-2 로 찾으면 L-20261008-0009 가 온다.
 * 명세에 문서번호의 대소문자 규칙이 없다. 서버가 가리지 않고 찾아 주면 같은 계약이므로 여기서 막지 않는다
 */
function isWanted(contractNo: string | null, wanted: string): boolean {
  const sent = wanted.toUpperCase();
  const first = /^([^-]+-[^-]+-[^-]+)-\d+$/.exec(sent)?.[1];
  const got = contractNo?.toUpperCase();
  return got !== undefined && (got === sent || got === first);
}

/** 200 이지만 약속한 모양이 아니면 빈 화면이나 0건이 아니라 「불러오지 못했어요」로 보낸다 */
function badResponse() {
  return apiError('BAD_RESPONSE', '받은 내용을 읽지 못했어요.', 200);
}

/** 한 번에 받는 줄 수. 명세 기본값과 같다(최대 50) */
export const PAGE_SIZE = 20;

export type ContractPage = {
  filter: ContractFilter;
  /** 처음이면 null, 「더 보기」면 앞 응답의 nextCursor */
  cursor: string | null;
  /** 앞에서 이미 받은 줄. 새로 받은 줄을 뒤에 잇는다 */
  shown: AdminContractSummary[];
};

/** API-ADM-04. 앞에서 받은 줄까지 이어서 돌려준다. 문서번호로 찾았는데 다른 계약이 오면 보여 주지 않는다 */
export async function listContracts({ filter, cursor, shown }: ContractPage): Promise<AdminContractListResponse> {
  const query = { ...filter, cursor: cursor ?? undefined, size: PAGE_SIZE };
  const result = USE_MOCK
    ? await import('./mock/fixtures/contracts.ts').then(({ mockListContracts, mockContractDelay }) =>
        mockCall(() => mockListContracts(query), mockContractDelay(filter)),
      )
    : await request<AdminContractListResponse>('/admin/contracts', { query });
  if (!Array.isArray(result?.items) || !result.items.every(isSummary) || !isCount(result.totalCount) || result.totalCount < result.items.length || !orNull(isText)(result.nextCursor)) {
    throw badResponse();
  }
  const wanted = filter.contractNo;
  if (wanted && !result.items.every((item) => isWanted(item.contractNo, wanted))) throw badResponse();
  // 쪽을 넘기는 사이 계약이 늘면 같은 계약이 다시 올 수 있다
  const seen = new Set(shown.map((item) => item.contractId));
  return { ...result, items: [...shown, ...result.items.filter((item) => !seen.has(item.contractId))] };
}

/** API-ADM-12. 누른 계약과 다른 계약의 상세가 오면 보여 주지 않는다 */
export async function getContract(contractId: number): Promise<AdminContractDetailResponse> {
  const result = USE_MOCK
    ? await import('./mock/fixtures/contracts.ts').then(({ mockGetContract }) => mockCall(() => mockGetContract(contractId)))
    : await request<AdminContractDetailResponse>(`/admin/contracts/${contractId}`);
  if (
    !isContract(result?.contract) ||
    result.contract.contractId !== contractId ||
    !orNull(isRepayment)(result.repayment) ||
    !isCount(result.logId) ||
    !Array.isArray(result.unavailable) ||
    !result.unavailable.every(isText)
  ) {
    throw badResponse();
  }
  return result;
}
