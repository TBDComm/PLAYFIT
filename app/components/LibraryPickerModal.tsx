'use client'
import { useEnglish } from '@/app/components/Locale'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { LibraryGame } from '@/lib/steam'
import styles from './LibraryPickerModal.module.css'

interface Props {
  steamId: string
  externalLoading: boolean
  onClose: () => void
  onConfirm: (games: LibraryGame[]) => void
}

export default function LibraryPickerModal({ steamId, externalLoading, onClose, onConfirm }: Props) {
  const en = useEnglish()

  const [mounted, setMounted] = useState(false)
  const [games, setGames] = useState<LibraryGame[] | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [retryCount, setRetryCount] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    // 이전 요청 취소 후 새 컨트롤러 생성
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setGames(null)
    setFetchError(null)

    const timeoutId = setTimeout(() => controller.abort(), 10000)

    fetch(`/api/steam/library?steamId=${steamId}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { games?: LibraryGame[]; error?: string }) => {
        clearTimeout(timeoutId)
        if (data.error) setFetchError(en ? 'Couldn’t load your library.' : '라이브러리를 불러올 수 없어요')
        else setGames(data.games ?? [])
      })
      .catch(() => {
        clearTimeout(timeoutId)
        setFetchError(en ? 'Couldn’t load your library.' : '라이브러리를 불러올 수 없어요')
      })

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [steamId, retryCount, en])

  useEffect(() => {
    if (games !== null) searchRef.current?.focus()
  }, [games])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'Tab') {
        const modal = modalRef.current
        if (!modal) return
        const focusable = Array.from(
          modal.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null)
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const filtered = games ? games.filter((g) => g.name.toLowerCase().includes(search.toLowerCase())) : []

  function toggleGame(appid: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(appid)) {
        next.delete(appid)
      } else if (next.size < 5) {
        next.add(appid)
      }
      return next
    })
  }

  function handleConfirm() {
    const selectedGames = (games ?? []).filter((g) => selected.has(g.appid))
    onConfirm(selectedGames)
  }

  const content = (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        ref={modalRef}
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={en ? 'Select games from your library' : '라이브러리에서 게임 선택'}
      >
        <div className={styles.header}>
          <span className={styles.title}>{en ? 'Choose from library' : '라이브러리에서 선택'}</span>
          <span className={`${styles.count}${selected.size >= 5 ? ` ${styles.countFull}` : ''}`}>
            {selected.size >= 5
              ? en
                ? 'Selection full'
                : '최대 선택 완료'
              : en
                ? `${selected.size} / 5 selected`
                : `${selected.size} / 5 선택`}
          </span>
          <button className={styles.closeBtn} onClick={onClose} aria-label={en ? 'Close' : '닫기'}>
            ✕
          </button>
        </div>

        <div className={styles.searchWrap}>
          <input
            ref={searchRef}
            type="text"
            name="game-search"
            aria-label={en ? 'Search games' : '게임 검색'}
            className={styles.searchInput}
            placeholder={en ? 'Search games…' : '게임 검색…'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {/* 스크린 리더 상태 알림 — listbox 밖에 위치 */}
        <p role="status" aria-live="polite" aria-atomic="true" className={styles.srOnly}>
          {games === null && !fetchError
            ? en
              ? 'Loading library'
              : '라이브러리 불러오는 중'
            : fetchError
              ? fetchError
              : games !== null && filtered.length === 0
                ? en
                  ? 'No matches'
                  : '검색 결과가 없어요'
                : ''}
        </p>

        <div
          className={styles.list}
          role="listbox"
          aria-multiselectable="true"
          aria-label={en ? 'Games' : '게임 목록'}
        >
          {games === null && !fetchError && (
            <p className={styles.statusMsg}>{en ? 'Loading library…' : '라이브러리 불러오는 중…'}</p>
          )}
          {fetchError && (
            <>
              <p className={styles.statusMsg}>{fetchError}</p>
              <button type="button" className={styles.retryBtn} onClick={() => setRetryCount((c) => c + 1)}>
                {en ? 'Retry' : '다시 시도'}
              </button>
            </>
          )}
          {games !== null && filtered.length === 0 && (
            <p className={styles.statusMsg}>{en ? 'No matches' : '검색 결과가 없어요'}</p>
          )}
          {filtered.map((game) => {
            const isSelected = selected.has(game.appid)
            const isDisabled = !isSelected && selected.size >= 5
            return (
              <button
                key={game.appid}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`${styles.gameRow}${isSelected ? ` ${styles.gameRowSelected}` : ''}${isDisabled ? ` ${styles.gameRowDisabled}` : ''}`}
                onClick={() => toggleGame(game.appid)}
                disabled={isDisabled}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://cdn.akamai.steamstatic.com/steam/apps/${game.appid}/capsule_sm_120.jpg`}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  width={80}
                  height={30}
                  className={styles.thumb}
                  onError={(e) => {
                    ;(e.target as HTMLImageElement).style.display = 'none'
                  }}
                />
                <span className={styles.gameName}>{game.name}</span>
                {game.playtime_hours > 0 && <span className={styles.playtime}>{game.playtime_hours}h</span>}
                <span className={styles.checkbox} aria-hidden="true">
                  {isSelected ? '☑' : '☐'}
                </span>
              </button>
            )
          })}
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.confirmBtn}
            onClick={handleConfirm}
            disabled={selected.size === 0 || externalLoading}
          >
            {externalLoading
              ? en
                ? 'Analyzing…'
                : '분석 중…'
              : selected.size === 0
                ? en
                  ? 'Choose a game'
                  : '게임을 선택해 주세요'
                : en
                  ? `Get picks for ${selected.size} selected`
                  : `${selected.size}개 게임으로 추천받기`}
          </button>
        </div>
      </div>
    </div>
  )

  if (!mounted) return null
  return createPortal(content, document.body)
}
