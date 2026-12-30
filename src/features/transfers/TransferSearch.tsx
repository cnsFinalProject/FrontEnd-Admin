// 06 거래(처음), 찾는 중, 맞는 번호 없음 · 주인: 진성민
// 0건 화면은 거래에 따로 없어 04d 회원의 모양과 문구를 따른다.
import otterMag from '../../assets/otter/pose_mag.png';
import { Hint, Panel, Skeleton } from '../../ui/Panel.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { Screen } from '../layout/Screen.tsx';

const MEANINGS = [
  ['처리 중', '보내고 있어요', '은행 점검을 기다릴 때도 이 상태예요'],
  ['확인 중', '아직 끝나지 않았어요', '실패가 아니에요. 반환 보류일 수 있어요'],
  ['완료', '돈이 도착했어요', '끝난 때가 함께 보여요'],
  ['실패', '돈을 보내지 못했어요', '실패 이유가 함께 보여요'],
];

type Props = {
  text: string;
  onText: (value: string) => void;
  /** 보내기 전에 막은 이유 */
  inputError: string | null;
  loading: boolean;
  notFound: boolean;
  onFind: () => void;
};

export function TransferSearch({ text, onText, inputError, loading, notFound, onFind }: Props) {
  const first = !loading && !notFound;
  return (
    <Screen
      recording
      title={
        notFound ? (
          <>
            검색 결과 <em>0건</em>
          </>
        ) : (
          '거래'
        )
      }
      sub={loading ? '거래를 찾고 있어요' : notFound ? '번호를 끝까지 넣어야 찾아요' : '요청번호로 한 건을 찾아요'}
    >
      <div className="transfers transfers--search">
        <Panel className="transfers__find">
          {first ? <h2 className="transfers__ask">어떤 거래를 찾을까요?</h2> : null}
          <SearchBox
            key="search"
            label="요청번호로 거래 찾기"
            placeholder="요청번호를 끝까지 입력해 주세요"
            value={text}
            onChange={onText}
            onSubmit={onFind}
            error={inputError}
            autoFocus
          />
          {first ? <Hint lines={['요청번호를 모르면 계약 상세나 이상 건에서 눌러 들어와요.']} /> : null}
          {loading ? (
            <div className="transfers__loading">
              <Skeleton width={240} height={24} />
              <Skeleton width={420} height={16} />
            </div>
          ) : null}
          {notFound ? (
            <div className="transfers__none">
              <h2>맞는 번호가 없어요</h2>
              <p>
                번호를 다시 확인해 주세요.
                <br />
                번호 일부로는 찾지 않아요.
              </p>
            </div>
          ) : null}
          <img className="transfers__otter" src={otterMag} alt="" width={255} height={300} />
        </Panel>

        <Panel title="거래 상태의 뜻" foot={notFound ? '못 찾은 검색도 조회 기록에 남아요' : '거래를 찾으면 조회 기록이 남아요'}>
          <dl className="meanings">
            {MEANINGS.map(([label, value, note]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <strong>{value}</strong>
                  <span>{note}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </Screen>
  );
}
