// 회원 상태와 가입 단계 표시 · 주인: 진성민
// 피그마 04b 회원 상세(PIN 잠김), 04c 회원 상세(가입 대기). F-ADM-03: PENDING 과 ACTIVE 를 합치지 않고, 저장이 끝난 값만 보인다.

import type { AdminMember, MemberStatus, SignupStep } from '../types/index.ts';
import type { StatusTone } from '../ui/theme.ts';

/** 정지, 탈퇴, 가입 만료의 이름, 색, 아래 문구는 피그마에 없어 둔 가안이다. 정지는 1차에 만들지 않는 상태다(확정 23) */
const STATUS: Record<MemberStatus, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: '이용 중', tone: 'grn' },
  PENDING: { label: '가입 대기', tone: 'blue' },
  SUSPENDED: { label: '정지', tone: 'red' },
  WITHDRAWN: { label: '탈퇴', tone: 'gry' },
  EXPIRED: { label: '가입 만료', tone: 'gry' },
};

/** 모르는 상태가 오면 아는 상태로 바꾸지 않고 받은 값을 그대로 보인다 */
export function memberStatus(status: MemberStatus): { label: string; tone: StatusTone } {
  return Object.hasOwn(STATUS, status) ? STATUS[status] : { label: status, tone: 'gry' };
}

export const SIGNUP_STEPS = ['아이디', '약관', '본인인증', '주계좌', 'PIN'] as const;

/** 회원 행은 본인인증 뒤에 생겨 user 서비스는 ACCOUNT 만 준다(INT-USR-06, user-service #66). TERMS, IDENTITY 는 nextStep 의 나머지 값이다 */
const STEP_INDEX: Record<SignupStep, number> = { TERMS: 1, IDENTITY: 2, ACCOUNT: 3 };

const STEP_SENTENCE: Record<SignupStep, string> = {
  TERMS: '약관에 아직 동의하지 않았어요.',
  IDENTITY: '본인인증을 아직 하지 않았어요.',
  ACCOUNT: '주계좌를 아직 등록하지 않았어요.',
};

function knownStep(member: AdminMember): SignupStep | null {
  const step = member.status === 'PENDING' ? member.signupStep : null;
  return step !== null && Object.hasOwn(STEP_INDEX, step) ? step : null;
}

/** 끝난 단계 수. 이용 중이면 모두, 가입 대기면 멈춘 단계 앞까지. 서버가 알려 주지 않는 상태는 짐작하지 않고 null */
export function finishedSteps(member: AdminMember): number | null {
  if (member.status === 'ACTIVE') return SIGNUP_STEPS.length;
  const step = knownStep(member);
  return step ? STEP_INDEX[step] : null;
}

export type TimeLeft = { value: string; unit: string } | null;

/** 가입 대기 기한까지 남은 시간. 하루보다 적으면 시간, 한 시간보다 적으면 분. 지났거나 값이 없으면 null */
export function timeLeft(expiresAt: string | null, now: number): TimeLeft {
  const left = expiresAt === null ? NaN : Date.parse(expiresAt) - now;
  if (Number.isNaN(left) || left <= 0) return null;
  const minutes = left / 60_000;
  if (minutes >= 24 * 60) return { value: String(Math.floor(minutes / (24 * 60))), unit: '일' };
  if (minutes >= 60) return { value: String(Math.floor(minutes / 60)), unit: '시간' };
  return { value: String(Math.ceil(minutes)), unit: '분' };
}

/** 제목 아래 한 줄. strong 은 굵게 보인다 */
export function memberSummary(member: AdminMember, now: number): { strong: string; rest: string } {
  switch (member.status) {
    case 'ACTIVE':
      return member.pinLocked
        ? { strong: 'PIN이 잠겨', rest: '지금은 송금과 갚기를 못 해요' }
        : { strong: '', rest: '이용 중인 회원이에요' };
    case 'PENDING': {
      const step = knownStep(member);
      const left = timeLeft(member.pendingExpiresAt, now);
      return {
        strong: step ? STEP_SENTENCE[step] : '가입을 아직 마치지 않았어요.',
        rest: left ? `${left.value}${left.unit} 안에 마쳐야 해요` : '',
      };
    }
    case 'SUSPENDED':
      return { strong: '', rest: '정지된 회원이에요' };
    case 'WITHDRAWN':
      return { strong: '', rest: '탈퇴한 회원이에요' };
    case 'EXPIRED':
      return { strong: '', rest: '기한 안에 마치지 않아 가입이 끝났어요' };
    default:
      return { strong: '', rest: '' };
  }
}
