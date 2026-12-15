using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore.Storage;

namespace clinichm_api.Repositories
{
    /// <summary>
    /// Acceso a datos de una entidad. Todas las implementaciones comparten el mismo
    /// <c>AppDbContext</c> con alcance de request, así que la unidad de trabajo —confirmar los
    /// cambios pendientes y abrir una transacción que los cubra— vive aquí: cualquier repositorio
    /// del request abre y confirma el mismo trabajo.
    /// </summary>
    public interface IRepository<T> where T : class
    {
        Task<IEnumerable<T>> GetAllAsync();
        Task<T?> GetByIdAsync(int id);
        Task<IEnumerable<T>> FindAsync(Expression<Func<T, bool>> predicate);

        /// <summary>
        /// Una página del listado, con el total de filas que cumplen el filtro. Exige un orden
        /// explícito: sin <c>ORDER BY</c> el motor puede devolver filas distintas en cada página.
        /// </summary>
        Task<(List<T> Items, int Total)> GetPagedAsync(
            int page,
            int pageSize,
            Expression<Func<T, bool>>? predicate,
            Func<IQueryable<T>, IOrderedQueryable<T>> orderBy);

        /// <summary>Marca la entidad para insertar. No confirma: ver <see cref="SaveAsync"/>.</summary>
        Task AddAsync(T entity);

        /// <summary>Marca la entidad como modificada. No confirma: ver <see cref="SaveAsync"/>.</summary>
        Task UpdateAsync(T entity);

        /// <summary>Marca la entidad para borrar. No confirma: ver <see cref="SaveAsync"/>.</summary>
        Task DeleteAsync(int id);

        /// <summary>Confirma en un solo viaje todo lo pendiente del request.</summary>
        Task<int> SaveAsync(CancellationToken cancellationToken = default);

        /// <summary>
        /// Abre una transacción que cubre todos los repositorios del request. Confirmarla es
        /// responsabilidad de quien la abre; liberarla sin confirmar deshace lo escrito.
        /// Devuelve <c>null</c> cuando el proveedor no soporta transacciones (el InMemory de las
        /// pruebas): el flujo corre igual, sin la garantía de atomicidad que da el motor real.
        /// </summary>
        Task<IDbContextTransaction?> BeginTransactionAsync(CancellationToken cancellationToken = default);
    }
}
