package com.leenjae.util;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;

/**
 * 출석부에서 쓰는 '예외 날짜' 한 곳 관리.
 * 프론트의 classbook-front/src/util/dateUtils.tsx 의 SAVE_EXTRA_DATES 와 같은 목록을 유지해야 한다.
 */
public final class AttendanceDates {

    private AttendanceDates() {
    }

    /**
     * 주일/토요일이 아니어도 출석 저장을 허용할 날짜 (성탄절 등 특별예배).
     * 당일에만 저장 가능하고, 오후 2시 마감은 적용하지 않는다.
     */
    public static final Set<LocalDate> SAVE_EXTRA_DATES = Set.of(
            LocalDate.of(2026, 12, 25)
    );

    public static boolean isSaveExtraDate(LocalDate date) {
        return SAVE_EXTRA_DATES.contains(date);
    }

    /**
     * 누적통계에 집계할 날짜인지 판단.
     * 토요일 찬양팀 데이터가 섞이는 것을 막기 위해 주일만 세되, 예외 날짜는 함께 집계한다.
     */
    public static boolean isCumulativeDate(LocalDate date) {
        return date.getDayOfWeek() == DayOfWeek.SUNDAY || isSaveExtraDate(date);
    }

    /**
     * [start, end] 안의 예외 날짜 중 '주일이 아닌' 것들.
     * ABCD 등급은 분모를 주일 수로 세므로, 주일이 아닌 예외 날짜 출석은 분자에서 빼야 비율이 맞는다.
     * 예외 날짜가 마침 주일이면 정상적인 주일 출석이므로 빼지 않는다.
     */
    public static Set<LocalDate> nonSundayExtraDatesBetween(LocalDate start, LocalDate end) {
        return SAVE_EXTRA_DATES.stream()
                .filter(d -> d.getDayOfWeek() != DayOfWeek.SUNDAY)
                .filter(d -> !d.isBefore(start) && !d.isAfter(end))
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
    }
}
