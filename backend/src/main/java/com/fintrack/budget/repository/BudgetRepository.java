package com.fintrack.budget.repository;

import com.fintrack.budget.entity.Budget;
import com.fintrack.common.dto.CategoryUseCount;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Every lookup takes the owner's id, so another user's budget is indistinguishable from a missing one. */
public interface BudgetRepository extends JpaRepository<Budget, UUID> {

    // The category name is part of every response, so load it with the budget.
    @EntityGraph(attributePaths = "category")
    Optional<Budget> findByIdAndUserId(UUID id, UUID userId);

    @EntityGraph(attributePaths = "category")
    List<Budget> findAllByUserIdAndMonthOrderByCategoryNameAscCurrencyAsc(UUID userId, LocalDate month);

    boolean existsByCategoryId(UUID categoryId);

    /** How many of the caller's own budgets, in any month, point at each of the given categories. */
    @Query("""
            select new com.fintrack.common.dto.CategoryUseCount(b.category.id, count(b))
            from Budget b
            where b.userId = :userId and b.category.id in :categoryIds
            group by b.category.id
            """)
    List<CategoryUseCount> countByCategoryIds(@Param("userId") UUID userId,
                                              @Param("categoryIds") Collection<UUID> categoryIds);
}
