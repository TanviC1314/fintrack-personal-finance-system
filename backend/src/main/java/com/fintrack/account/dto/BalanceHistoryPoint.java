package com.fintrack.account.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** The closing balance of an account at the end of one day. */
public record BalanceHistoryPoint(LocalDate date, BigDecimal balance) {
}
