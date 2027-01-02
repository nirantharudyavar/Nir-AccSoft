-- 029: Event details - edit Kannada name (EventName_K) from the admin site and add an optional Event Sub Category.
-- Safe to re-run. Run this BEFORE deploying the matching API build.

IF COL_LENGTH('NU_EventDetails', 'EventName_K') IS NULL
    ALTER TABLE NU_EventDetails ADD EventName_K NVARCHAR(500) NULL;
GO

IF COL_LENGTH('NU_EventDetails', 'EventSubCategory') IS NULL
    ALTER TABLE NU_EventDetails ADD EventSubCategory NVARCHAR(100) NULL;
GO

CREATE OR ALTER PROCEDURE NU_sp_EventDetail_Insert
    @EventCategoryKey INT,
    @EventGroupKey INT,
    @LanguageKey INT,
    @EventName VARCHAR(100),
    @EventDate DATETIME,
    @CreatedBy INT,
    @EventNameK NVARCHAR(500) = NULL,
    @EventSubCategory NVARCHAR(100) = NULL
AS
BEGIN
    INSERT INTO NU_EventDetails (EventCategoryKey, EventGroupKey, LanguageKey, EventName, EventName_K, EventSubCategory, EventDate, IsActive, CreatedBy, CreatedDate, ModifiedDate)
    VALUES (@EventCategoryKey, @EventGroupKey, @LanguageKey, @EventName,
            NULLIF(LTRIM(RTRIM(@EventNameK)), N''), NULLIF(LTRIM(RTRIM(@EventSubCategory)), N''),
            @EventDate, 1, @CreatedBy, GETDATE(), GETDATE());

    SELECT SCOPE_IDENTITY() AS EventKey;
END;
GO

CREATE OR ALTER PROCEDURE NU_sp_EventDetail_Update
    @EventKey INT,
    @EventCategoryKey INT,
    @EventGroupKey INT,
    @LanguageKey INT,
    @EventName VARCHAR(100),
    @EventDate DATETIME,
    @IsActive BIT,
    @ModifiedBy INT,
    @EventNameK NVARCHAR(500) = NULL,
    @EventSubCategory NVARCHAR(100) = NULL
AS
BEGIN
    UPDATE NU_EventDetails
    SET EventCategoryKey = @EventCategoryKey,
        EventGroupKey = @EventGroupKey,
        LanguageKey = @LanguageKey,
        EventName = @EventName,
        -- NULL means "not sent" (keep the stored value); an empty string clears it.
        EventName_K = CASE WHEN @EventNameK IS NULL THEN EventName_K ELSE NULLIF(LTRIM(RTRIM(@EventNameK)), N'') END,
        EventSubCategory = CASE WHEN @EventSubCategory IS NULL THEN EventSubCategory ELSE NULLIF(LTRIM(RTRIM(@EventSubCategory)), N'') END,
        EventDate = @EventDate,
        IsActive = @IsActive,
        ModifiedBy = @ModifiedBy,
        ModifiedDate = GETDATE()
    WHERE EventKey = @EventKey;
END;
GO

CREATE OR ALTER PROCEDURE NU_sp_EventDetail_GetAll
AS
BEGIN
    SELECT
        ed.EventKey,
        ed.EventCategoryKey,
        ec.EventCatName AS EventCategoryName,
        ed.EventSubCategory,
        ed.EventGroupKey,
        eg.EventGroupName,
        ed.LanguageKey,
        lm.LangName AS LanguageName,
        ed.EventName,
        ed.EventName_K AS EventNameK,
        ed.EventDate,
        ed.IsActive
    FROM NU_EventDetails ed
    LEFT JOIN NU_EventCategoryMaster ec ON ed.EventCategoryKey = ec.EventCatKey
    LEFT JOIN NU_EventGroups eg ON ed.EventGroupKey = eg.EventGroupId
    LEFT JOIN NU_LanguageMaster lm ON ed.LanguageKey = lm.LangKey
    WHERE ed.DeletedFlag = 0;
END;
GO
