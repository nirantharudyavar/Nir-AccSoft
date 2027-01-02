using DemoProject.Data.Entities;
using DemoProject.Repository.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace DemoProject.API.Controllers
{
    // Endpoints for the public website. No login, GET only, programme data only.
    // Results are cached for 1 minute so website visitors put almost no load on the database.
    [AllowAnonymous]
    [Route("api/public")]
    [ApiController]
    public class PublicController : ControllerBase
    {
        private const string ProgramsCacheKey = "public:programs";
        private readonly IPublicRepository _repository;
        private readonly IMemoryCache _cache;

        public PublicController(IPublicRepository repository, IMemoryCache cache)
        {
            _repository = repository;
            _cache = cache;
        }

        [HttpGet("programs")]
        [ResponseCache(Duration = 60, Location = ResponseCacheLocation.Any)]
        public async Task<ActionResult<List<PublicProgramModel>>> GetPrograms()
        {
            var programs = await _cache.GetOrCreateAsync(ProgramsCacheKey, entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(1);
                return _repository.GetProgramsAsync();
            });
            return Ok(programs);
        }
    }
}
