package com.fintrack.transaction.repository;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Net signed change in an account's balance on one calendar day. */
public record DailyNetChange(LocalDate date, BigDecimal net) {
}
