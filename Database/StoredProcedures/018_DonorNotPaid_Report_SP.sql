-- Donor Not Paid report
-- Calendar years, based on the EVENT the donor contributed to (not the receipt date):
-- each receipt counts for the year of its event group's StartDate (NU_EventGroups).
-- Lists donors whose LAST contribution year is YEAR(@AsOfDate) - @Years,
-- i.e. they have not contributed to any event in a later year.
-- Example in 2026: 2 years = last contributed to a 2024 event; 5 years = a 2021 event.
--
-- Exception: an event group that spans more than one calendar year (e.g. "Administration",
-- 2018 to 2039) has no single event year, so its receipts use the receipt date's year.
-- Receipts without an event group also use the receipt date's year.
--
-- Result set 1: one row per donor (summary)
-- Result set 2: all receipts of those donors (details, shown when a row is expanded)

CREATE OR ALTER PROCEDURE [dbo].[NU_sp_Report_DonorNotPaid]
    @Years            INT,
    @AsOfDate         DATE = NULL,
    @IncludeNeverPaid BIT  = 0
AS
BEGIN
    SET NOCOUNT ON;

    IF @AsOfDate IS NULL SET @AsOfDate = CAST(GETDATE() AS DATE);
    IF @Years IS NULL OR @Years < 1 SET @Years = 1;

    -- A donor qualifies when their last contribution year is this year.
    DECLARE @LastPaidYear INT = YEAR(@AsOfDate) - @Years;

    -- Every valid receipt with the year it counts for
    SELECT
        r.ReceiptId,
        r.DonorId,
        r.ReceiptNumber,
        r.ReceiptBook_Rno,
        r.ReceiptDate,
        r.ReceivedDate,
        r.EventGroupKey,
        eg.EventGroupName,
        eg.StartDate                                        AS EventStartDate,
        eg.EndDate                                          AS EventEndDate,
        CASE
            WHEN eg.EventGroupId IS NULL OR eg.StartDate IS NULL
              OR YEAR(ISNULL(eg.EndDate, eg.StartDate)) <> YEAR(eg.StartDate)
            THEN YEAR(r.ReceiptDate)
            ELSE YEAR(eg.StartDate)
        END                                                 AS EventYear,
        r.PaymentMode,
        ISNULL(r.CashAmount, 0)                             AS CashAmount,
        ISNULL(r.BankAmount, 0)                             AS BankAmount,
        ISNULL(r.CashAmount, 0) + ISNULL(r.BankAmount, 0)   AS Amount,
        r.ReferenceNumber,
        r.Description
    INTO #Contrib
    FROM NU_Receipts r
    LEFT JOIN NU_EventGroups eg ON eg.EventGroupId = r.EventGroupKey
    WHERE r.DeletedFlag = 0
      AND r.DonorId IS NOT NULL
      AND r.ReceiptDate <= @AsOfDate;

    ;WITH DonorTotals AS (
        SELECT
            c.DonorId,
            MIN(c.EventYear)  AS FirstEventYear,
            MAX(c.EventYear)  AS LastEventYear,
            COUNT(*)          AS ReceiptCount,
            SUM(c.Amount)     AS TotalContribution
        FROM #Contrib c
        GROUP BY c.DonorId
    ),
    LastEvent AS (
        -- Event(s) the donor contributed to in their last year, e.g. "Drama Fest 2024, Mathaih"
        SELECT
            t.DonorId,
            STRING_AGG(CAST(x.EventGroupName AS NVARCHAR(MAX)), ', ') AS LastEventNames
        FROM DonorTotals t
        CROSS APPLY (
            SELECT DISTINCT ISNULL(c.EventGroupName, '(No event)') AS EventGroupName
            FROM #Contrib c
            WHERE c.DonorId = t.DonorId AND c.EventYear = t.LastEventYear
        ) x
        GROUP BY t.DonorId
    )
    SELECT
        d.DonorId,
        d.DonorName,
        d.MobileNumber,
        d.Email,
        COALESCE(NULLIF(d.DCity, ''), NULLIF(d.DPlace, ''))  AS City,
        t.FirstEventYear,
        t.LastEventYear,
        le.LastEventNames,
        YEAR(@AsOfDate) - t.LastEventYear                    AS YearsSinceLastPaid,
        ISNULL(t.ReceiptCount, 0)                            AS ReceiptCount,
        ISNULL(t.TotalContribution, 0)                       AS TotalContribution
    INTO #NotPaid
    FROM NU_Donors d
    LEFT JOIN DonorTotals t ON t.DonorId = d.DonorId
    LEFT JOIN LastEvent le  ON le.DonorId = d.DonorId
    WHERE d.DeletedFlag = 0
      AND (
            (t.LastEventYear = @LastPaidYear)
         OR (t.LastEventYear IS NULL AND @IncludeNeverPaid = 1)
      );

    -- 1. Summary
    SELECT *
    FROM #NotPaid
    ORDER BY CASE WHEN LastEventYear IS NULL THEN 1 ELSE 0 END,
             DonorName;

    -- 2. Details: every contribution of those donors, latest event first
    SELECT
        c.DonorId,
        c.ReceiptId,
        c.ReceiptNumber,
        c.ReceiptBook_Rno,
        c.ReceiptDate,
        c.ReceivedDate,
        c.EventGroupName,
        c.EventStartDate,
        c.EventEndDate,
        c.EventYear,
        c.PaymentMode,
        c.CashAmount,
        c.BankAmount,
        c.Amount,
        c.ReferenceNumber,
        c.Description
    FROM #Contrib c
    INNER JOIN #NotPaid np ON np.DonorId = c.DonorId
    ORDER BY c.DonorId, c.EventYear DESC, c.EventStartDate DESC, c.ReceiptDate DESC, c.ReceiptId DESC;

    DROP TABLE #NotPaid;
    DROP TABLE #Contrib;
END;
GO
