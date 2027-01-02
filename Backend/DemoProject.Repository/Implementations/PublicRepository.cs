using Dapper;
using DemoProject.Data.Entities;
using DemoProject.Repository.Interfaces;
using Microsoft.Extensions.Configuration;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Linq;
using System.Threading.Tasks;

namespace DemoProject.Repository.Implementations
{
    // Read-only queries for the public website. Uses SELECT only on the event tables,
    // so it never changes data and needs no new database objects.
    public class PublicRepository : IPublicRepository
    {
        private readonly string _connectionString;

        public PublicRepository(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("AccSoftConnection");
        }

        // Programmes = event groups. Groups spanning more than 60 days (e.g. "Administration",
        // used only for accounting) are not programmes and are left out.
        private const string Sql = @"
SELECT g.EventGroupId, g.EventGroupName, g.StartDate, g.EndDate, g.Description
FROM NU_EventGroups g
WHERE ISNULL(g.DeletedFlag, 0) = 0
  AND ISNULL(g.IsActive, 1) = 1
  AND g.StartDate IS NOT NULL
  AND DATEDIFF(DAY, g.StartDate, ISNULL(g.EndDate, g.StartDate)) <= 60
ORDER BY g.StartDate DESC, g.EventGroupId DESC;

SELECT d.EventKey, d.EventGroupKey, d.EventName, NULLIF(LTRIM(RTRIM(d.EventName_K)), N'') AS EventNameK,
       NULLIF(LTRIM(RTRIM(d.EventSubCategory)), N'') AS EventSubCategory, d.EventDate,
       c.EventCatName AS CategoryName, l.LangName AS LanguageName, NULLIF(LTRIM(RTRIM(d.TeamName)), '') AS TeamName
FROM NU_EventDetails d
LEFT JOIN NU_EventCategoryMaster c ON c.EventCatKey = d.EventCategoryKey
LEFT JOIN NU_LanguageMaster l ON l.LangKey = d.LanguageKey
WHERE ISNULL(d.DeletedFlag, 0) = 0
  AND ISNULL(d.IsActive, 1) = 1
ORDER BY d.EventDate, d.EventKey;";

        public async Task<List<PublicProgramModel>> GetProgramsAsync()
        {
            using var connection = new SqlConnection(_connectionString);
            using var multi = await connection.QueryMultipleAsync(Sql);
            var programs = (await multi.ReadAsync<PublicProgramModel>()).ToList();
            var shows = (await multi.ReadAsync<PublicShowModel>()).ToList();

            var byGroup = shows.GroupBy(s => s.EventGroupKey).ToDictionary(g => g.Key, g => g.ToList());
            foreach (var p in programs)
            {
                if (!byGroup.TryGetValue(p.EventGroupId, out var list)) continue;
                p.Shows = list;
                p.Categories = list.Select(s => s.CategoryName).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList()!;
                p.Languages = list.Select(s => s.LanguageName).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList()!;
            }
            return programs;
        }
    }
}
