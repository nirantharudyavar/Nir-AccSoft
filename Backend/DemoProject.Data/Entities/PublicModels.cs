using System;
using System.Collections.Generic;

namespace DemoProject.Data.Entities
{
    // Read-only models for the public website (nirantharudyavar.org).
    // Only programme information is exposed: no amounts, donors or other financial data.
    public class PublicProgramModel
    {
        public int EventGroupId { get; set; }
        public string EventGroupName { get; set; } = string.Empty;
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public string? Description { get; set; }
        public List<string> Categories { get; set; } = new();
        public List<string> Languages { get; set; } = new();
        public List<PublicShowModel> Shows { get; set; } = new();
    }

    public class PublicShowModel
    {
        public int EventKey { get; set; }
        public int EventGroupKey { get; set; }
        public string EventName { get; set; } = string.Empty;
        public string? EventNameK { get; set; }   // Kannada name (NU_EventDetails.EventName_K)
        public string? EventSubCategory { get; set; }   // optional, e.g. type of music programme
        public DateTime? EventDate { get; set; }
        public string? CategoryName { get; set; }
        public string? LanguageName { get; set; }
        public string? TeamName { get; set; }
    }
}
