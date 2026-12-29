package com.fintrack.category.dto;

import com.fintrack.category.entity.Category;
import java.time.Instant;
import java.util.UUID;

/**
 * A category, with how much of the owner's history points at it. {@code transactionCount} and
 * {@code budgetCount} are what stops a category being deleted, so a client can say why beforehand
 * instead of only after the attempt is refused. Both are 0 on the response to a create or a rename,
 * where the counts are not read.
 */
public record CategoryResponse(UUID id, String name, Instant createdAt, long transactionCount, long budgetCount) {

    public static CategoryResponse from(Category category) {
        return from(category, 0, 0);
    }

    public static CategoryResponse from(Category category, long transactionCount, long budgetCount) {
        return new CategoryResponse(category.getId(), category.getName(), category.getCreatedAt(),
                transactionCount, budgetCount);
    }
}
