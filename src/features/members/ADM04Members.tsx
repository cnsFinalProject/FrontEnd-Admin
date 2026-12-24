// 04 회원 조회 · 주인: 진성민
// 피그마 「1219 ADMIN」 04(2277:5897), 04b(2277:6112), 04c(2277:6363), 04d(2277:6614), 07b(2277:7023). F-ADM-03, F-ADM-07.
// 검색과 상세는 같은 주소(/members)에서 바뀐다. 아이디와 회원번호를 브라우저 주소와 방문 기록에 남기지 않기 위해서다.
// 그래서 새로 고치거나 메뉴 「회원」을 다시 누르면 언제나 처음 검색칸으로 돌아간다. 세 역할이 같은 화면을 본다(확정 7).
import { useState } from 'react';
import { useLocation } from 'react-router';
import { getMember, searchMembers } from '../../api/members.ts';
import { lookupErrorView } from '../../domain/lookupError.ts';
import { useAuditedLookup } from '../../lib/auditedLookup.ts';
import type { ApiError } from '../../types/index.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { MemberDetail } from './MemberDetail.tsx';
import { MemberSearch } from './MemberSearch.tsx';
import './members.css';

const TARGET = { object: '회원을', service: '회원 서비스' };

export function ADM04Members() {
  // 같은 메뉴를 다시 누르면 주소는 같고 key 만 바뀐다. 검색어와 결과를 버리고 처음부터 그린다
  const { key } = useLocation();
  return <Members key={key} />;
}

function Members() {
  const [text, setText] = useState('');
  const [emptyError, setEmptyError] = useState(false);
  const search = useAuditedLookup(searchMembers);
  const detail = useAuditedLookup(getMember);

  function find() {
    const query = text.trim();
    setEmptyError(query === '');
    if (query === '') return;
    // 찾기를 두 번 눌러 같은 조회 기록이 두 줄 남지 않게
    if (search.isPending && search.variables === query) return;
    search.mutate(query);
  }

  function backToSearch() {
    detail.reset();
    search.reset();
    setText('');
  }

  const status = detail.isPending
    ? '회원 상세를 불러오고 있어요'
    : detail.isSuccess
      ? '회원 상세를 불러왔어요'
      : search.isPending
        ? '회원을 찾고 있어요'
        : search.isSuccess && detail.isIdle
          ? `검색 결과 ${search.data.length}건`
          : '';

  return (
    <>
      <p className="visually-hidden" role="status">
        {status}
      </p>
      {renderView()}
    </>
  );

  function renderView() {
    if (detail.isError) return <MembersError error={detail.error} onRetry={() => detail.mutate(detail.variables)} onBack={backToSearch} />;
    if (!detail.isIdle) {
      return <MemberDetail userId={detail.variables} member={detail.data} loadedAt={detail.submittedAt} onBack={backToSearch} />;
    }
    if (search.isError) return <MembersError error={search.error} onRetry={() => search.mutate(search.variables)} onBack={backToSearch} />;
    return (
      <MemberSearch
        text={text}
        onText={(value) => {
          setText(value);
          setEmptyError(false);
        }}
        emptyError={emptyError}
        loading={search.isPending}
        items={search.data}
        onFind={find}
        onOpen={(userId) => detail.mutate(userId)}
      />
    );
  }
}

function MembersError({ error, onRetry, onBack }: { error: ApiError; onRetry: () => void; onBack: () => void }) {
  const view = lookupErrorView(error, TARGET);
  return (
    <Screen title="회원" sub="결과를 보여 주지 못하고 있어요" focusTitle>
      <div className="members members--error">
        <ErrorPanel
          title={view.title}
          lines={view.lines}
          note={view.note}
          actionLabel={view.action === 'search' ? '다시 찾기' : undefined}
          onAction={view.action === 'retry' ? onRetry : view.action === 'search' ? onBack : undefined}
          traceId={error.traceId}
        />
      </div>
    </Screen>
  );
}
