'use client'
import { apiError, localPath } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from '@/app/components/Locale'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/app/context/AuthContext'
import LoadingOverlay from '@/app/components/LoadingOverlay'
import type { ErrorCode } from '@/types'
import styles from './page.module.css'

const STEAM_URL_REGEX = /steamcommunity\.com\/(id|profiles)\//

type ValidationStatus =
  | 'idle'
  | 'checking'
  | 'valid'
  | 'private'
  | 'insufficient'
  | 'resolve_failed'
  | 'invalid_url'

const INVALID_STATUSES: ValidationStatus[] = ['private', 'insufficient', 'resolve_failed', 'invalid_url']

export default function SquadPage() {
  const en = useEnglish()
  const ERROR_MESSAGES: Partial<Record<ErrorCode, string>> = {
    INVALID_URL: en ? 'Enter different Steam profiles.' : '서로 다른 Steam 프로필 주소를 입력해 주세요',
    ALL_PRIVATE: en
      ? 'All profiles are private. Make them public and try again.'
      : '모든 멤버의 프로필이 비공개예요. 공개로 설정 후 시도해주세요',
    NOT_ENOUGH_MEMBERS: en ? 'At least two valid profiles are required.' : '유효한 멤버가 2명 이상 필요해요',
    NO_GAMES_IN_BUDGET: en
      ? 'No new multiplayer matches. Adjust your budget or check shared games.'
      : '조건에 맞는 새로운 멀티게임이 없어요. 예산을 조정하거나 공통 게임을 찾아보세요.',
    GENERAL_ERROR: en
      ? 'Something went wrong. Try again soon.'
      : '오류가 발생했어요. 잠시 후 다시 시도해주세요',
    DB_NOT_READY: en
      ? 'Server warming up. Please try again.'
      : '서버가 아직 준비 중이에요. 잠시 후 다시 시도해주세요',
    TAG_EXTRACTION_FAILED: en ? 'Couldn’t extract favorite tags.' : '취향 태그를 추출할 수 없어요',
  }
  const VALIDATION_MESSAGES: Partial<Record<ValidationStatus, string>> = {
    private: en
      ? 'Private profile. Make it public on Steam.'
      : '비공개 프로필이에요. Steam 설정에서 공개로 변경해주세요',
    insufficient: en
      ? 'Play at least five games to continue.'
      : '플레이 기록이 너무 적어요 (최소 5개 게임이 필요합니다)',
    resolve_failed: en ? 'Steam profile not found.' : 'Steam 프로필을 찾을 수 없어요',
    invalid_url: en ? 'Enter a valid Steam profile URL.' : '올바른 Steam 프로필 URL을 입력해주세요',
  }

  const router = useRouter()
  const { steamId: contextSteamId } = useAuth()

  const [urls, setUrls] = useState<string[]>(['', ''])
  const [validations, setValidations] = useState<ValidationStatus[]>(['idle', 'idle'])
  const [common, changeMode] = useState(true)
  const [near, setNear] = useState<{ appid: number; name: string; price: number | null }[]>([])
  const [saved, remember] = useState<string[]>([])
  const [notice, notify] = useState('')
  const key = 'guildeline:squad'
  useEffect(() => {
    try {
      const roster = JSON.parse(localStorage.getItem(key) ?? '[]')
      if (
        Array.isArray(roster) &&
        roster.length >= 2 &&
        roster.length <= 4 &&
        roster.every((u) => typeof u === 'string' && STEAM_URL_REGEX.test(u))
      )
        remember(roster)
    } catch {}
  }, [])
  function save(list: string[]) {
    try {
      if (list.length) localStorage.setItem(key, JSON.stringify(list))
      else localStorage.removeItem(key)
      remember(list)
      notify(
        list.length
          ? en
            ? 'Profiles saved in this browser.'
            : '이 브라우저에 주소를 저장했어요.'
          : en
            ? 'Saved profiles cleared.'
            : '저장한 주소를 삭제했어요.',
      )
    } catch {
      notify(en ? 'Couldn’t save to this browser.' : '브라우저에서 저장할 수 없어요.')
    }
  }
  function restore() {
    show(null)
    setUrls(saved)
    setValidations(saved.map(() => 'idle'))
    saved.forEach((url, i) => triggerValidation(i, url))
    notify(en ? 'Loaded saved members.' : '저장한 멤버를 불러왔어요.')
  }
  const [results, show] = useState<{ appid: number; name: string; multi: boolean; fits: boolean }[] | null>(
    null,
  )
  const [onlyMulti, filter] = useState(false)
  const [term, find] = useState('')
  const [limit, setLimit] = useState(24)
  const matches = results?.filter(
    (g) => (!onlyMulti || g.multi) && g.name.toLowerCase().includes(term.trim().toLowerCase()),
  )
  const voteIds =
    matches
      ?.filter((g) => g.fits)
      .slice(0, 8)
      .map((g) => g.appid) ?? []
  const roster = urls.map((u) => u.trim()).filter(Boolean)
  const [budget, setBudget] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const debounceRefs = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const versionRefs = useRef<Map<number, number>>(new Map())

  // 언마운트 시 debounce 정리
  useEffect(() => {
    const refs = debounceRefs.current
    return () => {
      refs.forEach((timer) => clearTimeout(timer))
    }
  }, [])

  const triggerValidation = useCallback((index: number, url: string) => {
    const existing = debounceRefs.current.get(index)
    if (existing) clearTimeout(existing)

    const version = (versionRefs.current.get(index) ?? 0) + 1
    versionRefs.current.set(index, version)
    if (!STEAM_URL_REGEX.test(url)) {
      setValidations((prev) => {
        const next = [...prev]
        next[index] = 'idle'
        return next
      })
      return
    }

    // 유효한 URL — 디바운스 전에 즉시 checking 표시
    setValidations((prev) => {
      const next = [...prev]
      next[index] = 'checking'
      return next
    })

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/squad/validate?url=${encodeURIComponent(url)}`)
        const data = (await res.json()) as { status: ValidationStatus }

        if (versionRefs.current.get(index) !== version) return
        setValidations((prev) => {
          const next = [...prev]
          next[index] = data.status
          return next
        })
      } catch {
        if (versionRefs.current.get(index) !== version) return
        setValidations((prev) => {
          const next = [...prev]
          next[index] = 'idle'
          return next
        })
      }
    }, 700)

    debounceRefs.current.set(index, timer)
  }, [])

  // 호스트 Steam URL 자동 채우기
  useEffect(() => {
    if (contextSteamId) {
      const url = `https://steamcommunity.com/profiles/${contextSteamId}`
      show(null)
      setUrls((prev) => {
        const next = [...prev]
        next[0] = url
        return next
      })
      triggerValidation(0, url)
    }
  }, [contextSteamId, triggerValidation])

  // 에러 발생 시 포커스 이동
  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  function handleUrlChange(index: number, value: string) {
    show(null)
    setUrls((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
    triggerValidation(index, value)
  }

  function addMember() {
    if (urls.length < 4) {
      show(null)
      setUrls((prev) => [...prev, ''])
      setValidations((prev) => [...prev, 'idle'])
    }
  }

  function removeMember(index: number) {
    show(null)
    // 버전 bump — 해당 슬롯의 진행 중인 요청 무효화
    versionRefs.current.set(index, (versionRefs.current.get(index) ?? 0) + 1)
    const existing = debounceRefs.current.get(index)
    if (existing) clearTimeout(existing)
    debounceRefs.current.delete(index)
    setUrls((prev) => prev.filter((_, i) => i !== index))
    setValidations((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const filled = urls.filter((u) => u.trim())
    if (filled.length < 2) {
      setError(en ? 'Enter at least two Steam URLs.' : 'Steam URL을 최소 2개 입력해주세요')
      return
    }
    for (const u of filled) {
      if (!STEAM_URL_REGEX.test(u)) {
        setError(
          ERROR_MESSAGES['INVALID_URL'] ??
            (en ? 'Enter a valid Steam URL.' : '올바른 Steam URL을 입력해주세요'),
        )
        return
      }
    }

    setLoading(true)
    if (common) {
      show(null)
      try {
        const res = await fetch('/api/squad/common', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ memberUrls: filled }),
        })
        const data = await res.json()
        if (!res.ok)
          setError(apiError(data.message, en) || (en ? 'Couldn’t load games.' : '목록을 가져오지 못했어요.'))
        else {
          find('')
          filter(false)
          setLimit(24)
          setNear(data.almost ?? [])
          show(data.games)
          requestAnimationFrame(() => document.getElementById('common-games')?.focus())
        }
      } catch {
        setError(en ? 'Couldn’t load games.' : '목록을 가져오지 못했어요.')
      } finally {
        setLoading(false)
      }
      return
    }
    try {
      const res = await fetch('/api/squad', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          memberUrls: filled,
          budget: !freeOnly && budget ? Number(budget) : undefined,
          freeOnly,
        }),
      })

      const data = (await res.json()) as { shareToken?: string; error?: ErrorCode }

      if (!res.ok || !data.shareToken) {
        const code = data.error ?? 'GENERAL_ERROR'
        setError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES['GENERAL_ERROR']!)
        setLoading(false)
        return
      }

      router.push(localPath(`/squad/${data.shareToken}`, en))
    } catch {
      setError(ERROR_MESSAGES['GENERAL_ERROR']!)
      setLoading(false)
    }
  }

  return (
    <>
      {loading && (
        <LoadingOverlay
          message={
            common
              ? en
                ? 'Comparing libraries…'
                : '공통 라이브러리 확인 중…'
              : en
                ? 'Matching squad preferences…'
                : '스쿼드 취향 분석 중…'
          }
        />
      )}

      <main id="main-content" className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>{en ? 'Squad match' : '스쿼드 분석'}</h1>
          <p className={styles.subtitle}>
            {en
              ? 'Use 2–4 public Steam profiles to find games to play together.'
              : '2~4명의 공개 Steam 프로필로 함께 할 게임을 찾아보세요.'}
          </p>
          <Link className={styles.shortcut} href="/tonight">
            {en ? 'Pick by group size and time without profiles →' : '프로필 없이 인원과 시간으로 고르기 →'}
          </Link>
        </header>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.modeToggle}>
            {[en ? 'New games' : '새 게임 추천', en ? 'Shared games' : '공통 보유 게임'].map((label, i) => (
              <button
                key={label}
                type="button"
                disabled={loading}
                aria-pressed={common === !!i}
                className={`${styles.toggleBtn} ${common === !!i ? styles.toggleActive : ''}`}
                onClick={() => {
                  changeMode(!!i)
                  setError(null)
                  show(null)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className={styles.explain}>
            {common
              ? en
                ? 'Find games everyone owns. For groups of three or more, also see multiplayer games missing from just one library. Free games depend on play history. Comparisons aren’t saved as share links.'
                : '모두가 보유한 게임과 한 명만 없는 멀티게임(3인 이상)을 찾아요. 무료 게임은 플레이한 기록에 따라 달라질 수 있어요. 비교 결과는 공유 링크로 저장하지 않아요.'
              : en
                ? 'Find shared interests from play history and exclude games any member owns. Your results come with a share link.'
                : '플레이 기록에서 공통 취향을 찾고 멤버가 이미 가진 게임은 추천 후보에서 제외해요. 분석 결과에는 공유 링크가 만들어집니다.'}
          </p>
          {saved.length > 0 && (
            <div className={styles.roster}>
              <button type="button" onClick={restore}>
                {en ? 'Load' : '저장한'} {saved.length}
                {en ? ' players' : '명 불러오기'}
              </button>
              <button type="button" onClick={() => save([])}>
                {en ? 'Clear saved' : '저장 삭제'}
              </button>
            </div>
          )}
          <fieldset className={styles.urlFieldset} disabled={loading}>
            <legend className={styles.fieldLabel}>
              {en ? 'Member Steam profile URL' : '멤버 Steam 프로필 URL'}
              <span className={styles.countBadge}>{urls.length} / 4</span>
            </legend>

            {urls.map((url, index) => {
              const validation =
                common && validations[index] === 'insufficient' ? 'idle' : (validations[index] ?? 'idle')
              const errorMsg = VALIDATION_MESSAGES[validation] ?? null
              const isInvalid = INVALID_STATUSES.includes(validation)
              return (
                <div key={index} className={styles.urlRow}>
                  <label htmlFor={`url-${index}`} className={styles.urlLabel}>
                    {index === 0
                      ? en
                        ? 'Host (you)'
                        : '호스트 (나)'
                      : en
                        ? `Player ${index + 1}`
                        : `멤버 ${index + 1}`}
                  </label>
                  <div className={styles.urlFieldCol}>
                    <div className={styles.urlInputWrap}>
                      <input
                        id={`url-${index}`}
                        name={`member-url-${index}`}
                        type="url"
                        value={url}
                        onChange={(e) => handleUrlChange(index, e.target.value)}
                        placeholder={
                          en
                            ? 'https://steamcommunity.com/id/username'
                            : '예: https://steamcommunity.com/id/username'
                        }
                        className={`${styles.input} ${isInvalid ? styles.inputError : ''}`}
                        autoComplete="off"
                        spellCheck={false}
                        aria-describedby={errorMsg ? `url-error-${index}` : undefined}
                        aria-invalid={isInvalid ? 'true' : undefined}
                      />
                      {validation === 'checking' && (
                        <span className={styles.urlChecking} aria-hidden="true">
                          …
                        </span>
                      )}
                      {validation === 'valid' && (
                        <span className={styles.urlValid} aria-hidden="true">
                          ✓
                        </span>
                      )}
                      {isInvalid && (
                        <span className={styles.urlInvalid} aria-hidden="true">
                          ✕
                        </span>
                      )}
                    </div>
                    {errorMsg && (
                      <p id={`url-error-${index}`} className={styles.urlErrorMsg} aria-live="polite">
                        {errorMsg}
                      </p>
                    )}
                  </div>
                  {/* 행 삭제 — 최소 2개 유지 */}
                  {urls.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeMember(index)}
                      className={styles.removeBtn}
                      aria-label={
                        en
                          ? `Remove ${index === 0 ? 'host' : `player ${index + 1}`}`
                          : `${index === 0 ? '호스트' : `멤버 ${index + 1}`} 제거`
                      }
                    >
                      ✕
                    </button>
                  )}
                </div>
              )
            })}

            {urls.length < 4 && (
              <button type="button" onClick={addMember} className={styles.addBtn}>
                {en ? '+ Add player' : '+ 멤버 추가'}
              </button>
            )}
          </fieldset>

          {/* 예산 설정 */}
          {!common && (
            <div className={styles.optionRow}>
              <div className={styles.modeToggle}>
                <button
                  type="button"
                  className={`${styles.toggleBtn} ${!freeOnly ? styles.toggleActive : ''}`}
                  onClick={() => setFreeOnly(false)}
                  aria-pressed={!freeOnly}
                >
                  {en ? 'Budget (KRW)' : '예산 설정'}
                </button>
                <button
                  type="button"
                  className={`${styles.toggleBtn} ${freeOnly ? styles.toggleActive : ''}`}
                  onClick={() => setFreeOnly(true)}
                  aria-pressed={freeOnly}
                >
                  {en ? 'Free games' : '무료게임 추천'}
                </button>
              </div>

              {!freeOnly && (
                <div className={styles.budgetWrap}>
                  <label htmlFor="budget" className={styles.budgetLabel}>
                    {en ? 'Set budget' : '예산 설정하기'}
                  </label>
                  <div className={styles.budgetInputWrap}>
                    <input
                      id="budget"
                      type="number"
                      inputMode="numeric"
                      name="budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder={en ? '20000' : '예: 20000'}
                      className={`${styles.input} ${styles.budgetInput}`}
                      min={0}
                      aria-describedby="budget-unit"
                    />
                    <span id="budget-unit" className={styles.budgetUnit}>
                      {en ? ' KRW' : '원'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={styles.roster}>
            <button
              type="button"
              disabled={roster.length < 2 || !roster.every((u) => STEAM_URL_REGEX.test(u)) || loading}
              onClick={() => save(roster)}
            >
              {en ? 'Save profiles on this device' : '이 기기에 멤버 주소 저장'}
            </button>
            <span role="status">
              {notice || (en ? 'Use on personal devices only.' : '개인 기기에서만 사용하세요.')}
            </span>
          </div>
          {error && (
            <p ref={errorRef} className={styles.errorMsg} role="alert" tabIndex={-1}>
              {error}
            </p>
          )}

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {common ? (en ? 'Compare libraries' : '공통 게임 찾기') : en ? 'Match tastes' : '취향 분석 시작'}
          </button>
        </form>
        {results && matches && (
          <section tabIndex={-1} id="common-games" className={styles.common}>
            <h2>
              {en ? 'Games everyone owns' : '함께 보유한 게임'} {results.length}
              {en ? ' games' : '개'}
            </h2>
            {results.length ? (
              <>
                <p className={styles.explain}>
                  {en
                    ? 'Tags are a starting point. Check online co-op and player limits on Steam.'
                    : '멀티플레이 태그는 참고용이에요. 온라인 협동과 지원 인원은 상점에서 확인해 주세요.'}
                </p>
                <input
                  type="search"
                  placeholder={en ? 'Search shared games' : '공통 게임 검색'}
                  aria-label={en ? 'Search shared games' : '공통 게임 검색'}
                  value={term}
                  className={styles.input}
                  onChange={(e) => {
                    find(e.target.value)
                    setLimit(24)
                  }}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={onlyMulti}
                    onChange={(e) => {
                      filter(e.target.checked)
                      setLimit(24)
                    }}
                  />{' '}
                  {en ? 'Multiplayer or co-op tags only' : '멀티·협동 태그가 있는 게임만 보기'}
                </label>
                <p role="status">
                  {matches.length}
                  {en ? ' matches' : '개 일치'}
                </p>
                {voteIds.length > 0 && (
                  <Link
                    className={styles.shortcut}
                    href={'/tonight?players=' + roster.length + '&games=' + voteIds.join(',') + '#shortlist'}
                  >
                    {en ? 'Use' : '검색 결과의 멀티 후보'} {voteIds.length}
                    {en ? ' games for a draw or poll →' : '개로 뽑기 · 투표 →'}
                  </Link>
                )}
                {matches.slice(0, limit).map((g) => (
                  <a
                    key={g.appid}
                    target="_blank"
                    rel="noreferrer"
                    href={'https://store.steampowered.com/app/' + g.appid + '/'}
                  >
                    {g.name}
                    <span>{g.multi && (en ? 'Multiplayer · ' : '멀티·협동 · ')}Steam ↗</span>
                  </a>
                ))}
                {matches.length > limit && (
                  <button className={styles.addBtn} onClick={() => setLimit(limit + 24)}>
                    {en ? 'More' : '더 보기'}
                  </button>
                )}
              </>
            ) : (
              <p>
                {en
                  ? 'No shared games. Look for free titles in New games.'
                  : '모두에게 공통된 게임이 없어요. 새 게임 추천에서 무료 게임을 찾아보세요.'}
              </p>
            )}
            {near.length > 0 && (
              <>
                <h2>{en ? 'One copy away' : '한 명만 더 있으면'}</h2>
                <p className={styles.explain}>
                  {en
                    ? 'Only one player is missing these games. Prices estimate one additional copy in KRW. Free games may only need installation.'
                    : '멤버 한 명의 목록에만 없는 멀티게임입니다. 가격은 한 명이 추가로 구입할 때의 예상 금액입니다. 무료 게임은 설치만 하면 되는지 확인하세요.'}
                </p>
                {near.map((g) => (
                  <a
                    key={g.appid}
                    href={'https://store.steampowered.com/app/' + g.appid + '/'}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {g.name}
                    <span>
                      {g.price === null
                        ? en
                          ? 'Check price'
                          : '가격 확인'
                        : g.price === 0
                          ? en
                            ? 'Free'
                            : '무료'
                          : (en ? 'About ' : '약 ') +
                            g.price.toLocaleString(en ? 'en-US' : 'ko-KR') +
                            (en ? ' KRW' : '원')}{' '}
                      ↗
                    </span>
                  </a>
                ))}
              </>
            )}
          </section>
        )}
      </main>
    </>
  )
}
