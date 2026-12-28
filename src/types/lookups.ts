// 계약 조회와 거래 조회 타입 · 주인: 진성민
// 이름과 모양은 API 명세 초안 v0.6.67 의 API-ADM-04, 05, 12, 「코드 정의」 탭을 그대로 따른다.

/** 계약 상태(contract.status). 화면 이름은 domain/contract.ts */
export type ContractStatus =
  | 'WAITING_PEER'
  | 'PEER_JOINED'
  | 'PEER_CONFIRMED'
  | 'NEGOTIATING'
  | 'SIGNING'
  | 'CONCLUDED'
  | 'DISBURSING'
  | 'REPAYING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ENDED';

/** API-ADM-04 query. 모두 선택이다. from, to 는 계약을 만든 한국 날짜(YYYY-MM-DD, 양 끝 포함) */
export type ContractFilter = {
  contractNo?: string;
  status?: ContractStatus;
  from?: string;
  to?: string;
};

/** API-ADM-04 items[] */
export type AdminContractSummary = {
  contractId: number;
  /** 처음 문서번호. 합의 전이면 null */
  contractNo: string | null;
  status: ContractStatus;
  /** 지금 유효한 차용증 버전. 체결 전에는 0 */
  version: number;
  /** 원 단위. 합의 전이면 null */
  amount: number | null;
  /** 아래 시각은 모두 ISO-8601 UTC */
  createdAt: string;
  concludedAt: string | null;
  endedAt: string | null;
};

/** API-ADM-04 계약 조회 응답 */
export type AdminContractListResponse = {
  items: AdminContractSummary[];
  totalCount: number;
  nextCursor: string | null;
};

/** 서버가 가린 이름만 온다. nameMasked 만 null 이면 회원 서비스가 답하지 않은 것이다 */
export type ContractParty = { nameMasked: string | null };

/** API-ADM-12 contract */
export type AdminContract = AdminContractSummary & {
  /** 명세에 값 목록이 없어 회원 앱 API 의 method(QR, INVITE)와 같다고 본 가안이다. 3.8.2 에서 확인한다 */
  connectMethod: string | null;
  /** null 이면 상대가 아직 없는 것이다 */
  lender: ContractParty | null;
  borrower: ContractParty | null;
  /** 가장 최근에 송금을 시작한 시각 */
  disbursingAt: string | null;
  openCancelRequest: boolean;
  openChangeRequest: boolean;
};

/** 대체된 회차(SUPERSEDED)는 오지 않는다(확정 34) */
export type InstallmentStatus = 'SCHEDULED' | 'PAID' | 'OVERDUE';

export type AdminInstallment = {
  /** 1, 2, 나눈 회차는 2-1 */
  label: string;
  /** 한국 날짜 YYYY-MM-DD */
  dueDate: string;
  amount: number;
  paidAt: string | null;
  status: InstallmentStatus;
  /** 가장 최근 갚기 요청번호 */
  requestNo: string | null;
};

/** API-ADM-12 repayment. 금액은 송금 전에 null 로 올 수 있다고 보고 받는다 */
export type AdminRepayment = {
  principal: number | null;
  paid: number | null;
  remaining: number | null;
  /** 송금이 확정 성공한 시각 */
  disbursedAt: string | null;
  disburseRequestNo: string | null;
  /** 송금이 끝나기 전에는 빈 목록 */
  installments: AdminInstallment[];
};

/** API-ADM-12 계약 상세 조회 응답 */
export type AdminContractDetailResponse = {
  contract: AdminContract;
  /** null 이면 송금 서비스가 답하지 않은 것이다 */
  repayment: AdminRepayment | null;
  /** 이 조회의 기록번호 */
  logId: number;
  /** 답하지 않은 서비스 이름(trade) */
  unavailable: string[];
};

export type TransferKind = 'DISBURSE' | 'REPAY';

/** 회원 앱과 같은 네 상태로 본 가안이다. API-ADM-05 에 값 목록이 적혀 있지 않아 3.8.2 에서 확인한다 */
export type TransferStatus = 'REQUESTED' | 'CONFIRMING' | 'COMPLETED' | 'FAILED';

/** API-ADM-05 transfer */
export type AdminTransfer = {
  requestNo: string;
  kind: TransferKind;
  amount: number;
  status: TransferStatus;
  /** 실패가 아니면 null */
  failureCode: string | null;
  requestedAt: string;
  completedAt: string | null;
};

/** API-ADM-05 거래 조회 응답. 없는 번호는 404 다 */
export type AdminTransferResponse = { transfer: AdminTransfer };
